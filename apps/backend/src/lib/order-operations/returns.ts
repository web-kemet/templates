import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { orderOperationsInstalled, returnCommand } from "./policy";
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
      result.push({ ...order, lines, events, revision });
    }
    return {
      orders: result,
      physical_record_only: true,
      restock_execution_enabled: false,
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
