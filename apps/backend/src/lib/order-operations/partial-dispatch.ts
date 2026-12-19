import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { orderOperationsInstalled, partialDispatchCommand } from "./policy";
const database = (scope: MedusaContainer) =>
  scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
function enabled() {
  if (
    !orderOperationsInstalled() ||
    process.env.MERCHANT_PARTIAL_DISPATCH_ENABLED !== "true"
  )
    throw Error("Partial dispatch unavailable");
}
export async function readPartialDispatches(scope: MedusaContainer) {
  enabled();
  return database(scope).transaction(async (trx) => {
    await trx.raw(
      "set transaction isolation level repeatable read, read only;set local statement_timeout='3000ms'",
    );
    const conventionalInstalled = !!(await trx("merchant_shipping_install")
      .where({ version: 1 })
      .first());
    const candidates = await trx(
      conventionalInstalled
        ? "merchant_shipping_accounting as a"
        : "gateway_admission_accounting as a",
    )
      .join("order as o", "o.id", "a.order_id")
      .whereNull("o.deleted_at")
      .select("o.id", "o.display_id", "o.currency_code")
      .orderBy("a.completed_at", "desc")
      .orderBy("o.id")
      .limit(100);
    const orders: Record<string, unknown>[] = [];
    for (const row of candidates) {
      const { rows } = await trx.raw(
        "select gateway_partial_revision(?) revision",
        [row.id],
      );
      if (
        !(await trx("gateway_admission_accounting")
          .where({ order_id: row.id })
          .first()) &&
        process.env.MERCHANT_CONVENTIONAL_SHIPPING_ENABLED !== "true"
      )
        rows[0].revision = null;
      const history = await trx("merchant_partial_dispatch")
        .where({ order_id: row.id })
        .select("id", "created_at", "selection")
        .orderBy("sequence")
        .limit(100);
      if (!rows[0].revision && !history.length) continue;
      const lines = await trx("order_item as oi")
        .join("order_line_item as li", "li.id", "oi.item_id")
        .where({ "oi.order_id": row.id })
        .select(
          "li.id",
          "oi.quantity",
          "oi.shipped_quantity",
          trx.raw("left(li.title,201) as title"),
        )
        .orderBy("li.id")
        .limit(100);
      orders.push({
        ...row,
        revision: rows[0].revision,
        lines: lines.map((l) => ({
          ...l,
          title: String(l.title).slice(0, 200),
        })),
        shipments: history,
      });
    }
    return { orders, limit: 100, shipment_limit: 100 };
  });
}
export async function dispatchSelectedItems(
  scope: MedusaContainer,
  actor: string,
  id: string,
  raw: unknown,
) {
  enabled();
  const command = partialDispatchCommand(raw);
  if (!/^user_[A-Za-z0-9]+$/.test(actor) || !/^order_[A-Za-z0-9]+$/.test(id))
    throw Error("Invalid partial dispatch");
  return database(scope).transaction(async (trx) => {
    await trx.raw(
      `set local lock_timeout='5s';set local statement_timeout='30000ms';select pg_advisory_xact_lock(76124101);lock table inventory_level,reservation_item,stock_location,sales_channel_stock_location,"order",order_item,order_line_item,order_address,order_fulfillment,fulfillment,fulfillment_item,fulfillment_address,merchant_order_dispatch,merchant_order_operation,merchant_order_refund,merchant_order_delivery,merchant_partial_dispatch,merchant_partial_stock_effect,merchant_conventional_shipping,payment,capture,refund,order_payment_collection,merchant_payment_session,order_summary,order_credit_line in share row exclusive mode`,
    );
    const prior = await trx("merchant_partial_dispatch")
      .where({ order_id: id, command_id: command.command_id })
      .first();
    if (prior) {
      if (
        prior.revision !== command.revision ||
        !Array.isArray(prior.selection) ||
        prior.selection.length !== command.items.length ||
        prior.selection.some(
          (item: any, index: number) =>
            item.line_item_id !== command.items[index].line_item_id ||
            item.quantity !== command.items[index].quantity,
        )
      )
        throw Error("Command identity conflict");
      return { fulfillment_id: prior.effect.fulfillment.id, replay: true };
    }
    const installed = await trx.raw(
      "select count(*)::integer n from pg_trigger where not tgisinternal and tgenabled='O' and tgname='gateway_partial_dispatch_check'",
    );
    if (installed.rows[0].n !== 9)
      throw Error("Partial dispatch guards unavailable");
    const admission = await trx("gateway_admission_accounting")
      .where({ order_id: id })
      .select("admission_id")
      .first();
    if (!admission) {
      if (
        process.env.MERCHANT_CONVENTIONAL_SHIPPING_ENABLED !== "true" ||
        !(await trx("merchant_shipping_install").where({ version: 1 }).first())
      )
        throw Error("Conventional shipping unavailable");
      const current = await trx.raw(
        "select gateway_partial_revision(?) revision",
        [id],
      );
      if (current.rows[0]?.revision !== command.revision)
        throw Error("Conventional shipment requires reload");
      if (
        !(await trx("merchant_conventional_shipping")
          .where({ order_id: id })
          .first())
      )
        await trx("merchant_conventional_shipping").insert({
          id: "assigned-by-database",
          order_id: id,
          actor_id: actor,
          created_at: new Date(),
          completed_at: new Date(),
          funding: {},
          inventory: JSON.stringify([]),
        });
    }
    const [row] = await trx("merchant_partial_dispatch")
      .insert({
        id: "assigned-by-database",
        order_id: id,
        actor_id: actor,
        command_id: command.command_id,
        revision: command.revision,
        selection: JSON.stringify(command.items),
        created_at: new Date(),
        transaction_id: 0,
        effect: {},
      })
      .returning("*");
    for (const [table, key, array] of [
      ["fulfillment_address", "address", false],
      ["fulfillment", "fulfillment", false],
      ["fulfillment_item", "items", true],
      ["order_fulfillment", "link", false],
    ] as const) {
      await trx.raw(
        `insert into ?? select * from ${array ? "jsonb_populate_recordset" : "jsonb_populate_record"}(null::??,(select effect->? from merchant_partial_dispatch where id=?))`,
        [table, table, key, row.id],
      );
    }
    await trx.raw(
      `update order_item i set fulfilled_quantity=e.fulfilled_quantity,raw_fulfilled_quantity=e.raw_fulfilled_quantity,shipped_quantity=e.shipped_quantity,raw_shipped_quantity=e.raw_shipped_quantity,updated_at=e.updated_at from jsonb_populate_recordset(null::order_item,(select effect->'order_items' from merchant_partial_dispatch where id=?)) e where i.id=e.id`,
      [row.id],
    );
    await trx.raw(
      `update inventory_level l set stocked_quantity=e.stocked_quantity,raw_stocked_quantity=e.raw_stocked_quantity,reserved_quantity=e.reserved_quantity,raw_reserved_quantity=e.raw_reserved_quantity,updated_at=e.updated_at from jsonb_populate_recordset(null::inventory_level,(select jsonb_agg(v->'after') from merchant_partial_dispatch d,jsonb_array_elements(d.effect->'levels') v where d.id=?)) e where l.id=e.id`,
      [row.id],
    );
    await trx.raw(
      `update reservation_item r set quantity=e.quantity,raw_quantity=e.raw_quantity,deleted_at=e.deleted_at,updated_at=e.updated_at from jsonb_populate_recordset(null::reservation_item,(select effect->'reservations' from merchant_partial_dispatch where id=?)) e where r.id=e.id`,
      [row.id],
    );
    return { fulfillment_id: row.effect.fulfillment.id, replay: false };
  });
}
