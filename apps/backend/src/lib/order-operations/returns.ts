import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  orderOperationsInstalled,
  returnCommand,
  returnRestockCommand,
} from "./policy";
const db = (scope: MedusaContainer) =>
  scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
function enabled() {
  if (
    !orderOperationsInstalled() ||
    process.env.MERCHANT_RETURNS_ENABLED !== "true"
  )
    throw Error("Returns unavailable");
}
export async function readReturns(scope: MedusaContainer) {
  enabled();
  return db(scope).transaction(async (trx) => {
    await trx.raw(
      "set transaction isolation level repeatable read,read only;set local statement_timeout='3000ms'",
    );
    const orders = await trx("merchant_partial_dispatch as d")
      .join("order as o", "o.id", "d.order_id")
      .select("o.id", "o.display_id", "o.currency_code")
      .groupBy("o.id")
      .orderBy("o.created_at", "desc")
      .limit(100);
    const result: Record<string, unknown>[] = [];
    for (const order of orders) {
      const lines = await trx("order_item as i")
        .join("order_line_item as l", "l.id", "i.item_id")
        .where({ "i.order_id": order.id })
        .whereNull("i.deleted_at")
        .select("i.item_id as line_item_id", "l.title", "i.shipped_quantity");
      const events = await trx("merchant_return_event")
        .where({ order_id: order.id })
        .select("id", "request_id", "action", "items", "created_at")
        .orderBy("sequence");
      const revision = (
        await trx.raw("select merchant_return_revision(?) revision", [order.id])
      ).rows[0].revision;
      const restocks = await trx("merchant_return_restock")
        .where({ order_id: order.id })
        .select("id", "inspection_id", "created_at")
        .orderBy("created_at");
      const partial_refunds = await trx("merchant_partial_refund as r")
        .leftJoin("merchant_partial_refund_effect as e", "e.id", "r.id")
        .leftJoin("merchant_partial_refund_confirmation as c", "c.id", "r.id")
        .where({ "r.order_id": order.id })
        .select(
          "r.id",
          "r.inspection_id",
          "r.amount",
          trx.raw(
            "r.baseline->'funding'->'payment'->>'currency_code' as currency",
          ),
          trx.raw(
            "case when e.id is not null then 'refunded' when c.id is not null then 'accounting_pending' else 'reserved_do_not_resubmit' end as state",
          ),
        );
      result.push({
        ...order,
        lines,
        events,
        revision,
        restocks,
        partial_refunds,
        customer_requests: await trx("customer_return_request as cr")
          .where({ "cr.order_id": order.id })
          .whereNotExists(
            trx("merchant_return_event as e")
              .select(trx.raw("1"))
              .whereRaw("e.order_id=cr.order_id and e.request_id=cr.id"),
          )
          .select("cr.id", "cr.line_item_id", "cr.quantity", "cr.created_at")
          .orderBy("cr.created_at")
          .limit(100),
      });
    }
    return {
      orders: result,
      physical_record_only: true,
      restock_execution_enabled:
        process.env.MERCHANT_RETURN_RESTOCK_ENABLED === "true",
    };
  });
}
export async function recordReturn(
  scope: MedusaContainer,
  actor: string,
  id: string,
  raw: unknown,
) {
  enabled();
  const c = returnCommand(raw);
  if (!/^user_[A-Za-z0-9]+$/.test(actor) || !/^order_[A-Za-z0-9]+$/.test(id))
    throw Error("Invalid return identity");
  return db(scope).transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='30000ms';select pg_advisory_xact_lock(76124101);lock table merchant_return_event,merchant_order_refund,order_item,\"order\" in share row exclusive mode",
    );
    const prior = await trx("merchant_return_event")
      .where({ order_id: id, command_id: c.command_id })
      .first();
    if (prior) {
      if (
        prior.revision !== c.revision ||
        prior.action !== c.action ||
        prior.request_id !== c.request_id ||
        JSON.stringify(
          prior.items.map((i: any) => Object.entries(i).sort()),
        ) !== JSON.stringify(c.items.map((i) => Object.entries(i).sort()))
      )
        throw Error("Return command identity conflict");
      return { id: prior.id, replay: true };
    }
    const [event] = await trx("merchant_return_event")
      .insert({
        id: "database-assigned",
        order_id: id,
        actor_id: actor,
        command_id: c.command_id,
        request_id: c.request_id,
        revision: c.revision,
        action: c.action,
        items: JSON.stringify(c.items),
        created_at: new Date(),
      })
      .returning("id");
    return { id: event.id, replay: false };
  });
}

export async function restockReturn(
  scope: MedusaContainer,
  actor: string,
  id: string,
  raw: unknown,
) {
  enabled();
  const c = returnRestockCommand(raw);
  if (!/^user_[A-Za-z0-9]+$/.test(actor) || !/^order_[A-Za-z0-9]+$/.test(id))
    throw Error("Invalid restock identity");
  return db(scope).transaction(async (trx) => {
    await trx.raw(
      `set local lock_timeout='5s';set local statement_timeout='30000ms';select pg_advisory_xact_lock(76124101);lock table inventory_level,stock_location,merchant_return_event,merchant_return_restock,merchant_return_stock_effect,merchant_order_refund,"order",order_item in share row exclusive mode`,
    );
    const prior = await trx("merchant_return_restock")
      .where({ order_id: id, command_id: c.command_id })
      .first();
    if (prior) {
      if (
        prior.revision !== c.revision ||
        prior.inspection_id !== c.inspection_id
      )
        throw Error("Restock command identity conflict");
      return { id: prior.id, replay: true };
    }
    if (process.env.MERCHANT_RETURN_RESTOCK_ENABLED !== "true")
      throw Error("Return restocking unavailable");
    const guards = await trx.raw(
      "select count(*)::integer n from pg_trigger where not tgisinternal and tgenabled='O' and tgname in ('merchant_return_stock_check','merchant_return_stock_guard','merchant_return_inventory_truncate','merchant_return_restock_begin')",
    );
    if (guards.rows[0].n !== 6) throw Error("Restock guards unavailable");
    const [r] = await trx("merchant_return_restock")
      .insert({
        id: "database-assigned",
        order_id: id,
        inspection_id: c.inspection_id,
        actor_id: actor,
        command_id: c.command_id,
        revision: c.revision,
        effect: JSON.stringify([]),
        transaction_id: 0,
        created_at: new Date(),
      })
      .returning("*");
    await trx.raw(
      `update inventory_level l set stocked_quantity=e.stocked_quantity,raw_stocked_quantity=e.raw_stocked_quantity,updated_at=e.updated_at from jsonb_populate_recordset(null::inventory_level,(select jsonb_agg(v->'after') from merchant_return_restock r,jsonb_array_elements(r.effect) v where r.id=?)) e where l.id=e.id`,
      [r.id],
    );
    return { id: r.id, replay: false };
  });
}
