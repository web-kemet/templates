import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { orderOperationsInstalled } from "./policy";
import { createHash } from "node:crypto";
export const dispatchRevision = (
  orderId: string,
  operations: unknown,
  dispatchId: string | null,
) =>
  createHash("sha256")
    .update(JSON.stringify([orderId, operations, dispatchId]))
    .digest("hex");
/** Local manual warehouse dispatch, not a carrier purchase or remote shipment request. */
export async function dispatchPaidOrder(
  scope: MedusaContainer,
  actorId: string,
  orderId: string,
  command: { command_id: string; revision: string },
) {
  if (
    !orderOperationsInstalled() ||
    process.env.MERCHANT_MANUAL_DISPATCH_ENABLED !== "true" ||
    !/^order_[A-Za-z0-9]+$/.test(orderId) ||
    !/^user_[A-Za-z0-9]+$/.test(actorId) ||
    !/^[a-f0-9]{32}$/.test(command.command_id) ||
    !/^[a-f0-9]{64}$/.test(command.revision)
  )
    throw Error("Manual dispatch unavailable");
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  return db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='30s';select pg_advisory_xact_lock(76124101)",
    );
    await trx.raw(
      `lock table inventory_level,reservation_item,stock_location,sales_channel_stock_location,"order",order_item,order_line_item,order_address,order_fulfillment,fulfillment,fulfillment_item,fulfillment_address,merchant_order_dispatch,merchant_order_stock_effect in share row exclusive mode`,
    );
    const accounted = await trx("gateway_admission_accounting")
      .where({ order_id: orderId })
      .forUpdate()
      .first();
    if (!accounted) throw Error("Accounted order required");
    const prior = await trx("merchant_order_dispatch")
      .where({ order_id: orderId })
      .first();
    if (prior) {
      if (
        prior.command_id !== command.command_id ||
        prior.revision !== command.revision
      )
        throw Error("Order already dispatched; reload");
      return {
        state: "shipped",
        fulfillment_id: prior.effect.fulfillment.id,
        replay: true,
      };
    }
    if (
      await trx("merchant_partial_dispatch")
        .where({ order_id: orderId })
        .first()
    )
      throw Error(
        "Only untouched paid orders can use full dispatch; continue selected shipments",
      );
    const operations = await trx("merchant_order_operation")
      .where({ order_id: orderId })
      .select("id", "kind", "state", "result_code", "created_at")
      .orderBy("id");
    if (dispatchRevision(orderId, operations, null) !== command.revision)
      throw Error("Reload order before dispatch");
    const guards = await trx.raw(
      `select count(*)::integer n from pg_trigger where not tgisinternal and tgenabled='O' and tgname='gateway_manual_dispatch_check'`,
    );
    if (guards.rows[0].n !== 9)
      throw Error("Manual dispatch guards unavailable");
    // The trigger constructs every expected native row from persisted paid order/reservations.
    const [dispatch] = await trx("merchant_order_dispatch")
      .insert({
        id: "assigned-by-database",
        order_id: orderId,
        actor_id: actorId,
        command_id: command.command_id,
        revision: command.revision,
        created_at: new Date(),
        transaction_id: 0,
        effect: {},
      })
      .returning("*");
    // Keep PostgreSQL numerics and microsecond timestamps inside PostgreSQL, not a JS number round-trip.
    for (const [table, key, array] of [
      ["fulfillment_address", "address", false],
      ["fulfillment", "fulfillment", false],
      ["fulfillment_item", "items", true],
      ["order_fulfillment", "link", false],
    ] as const) {
      await trx.raw(
        `insert into ?? select * from ${array ? "jsonb_populate_recordset" : "jsonb_populate_record"}(null::??,
        (select effect->? from merchant_order_dispatch where id=?))`,
        [table, table, key, dispatch.id],
      );
    }
    await trx.raw(
      `update order_item target set fulfilled_quantity=expected.fulfilled_quantity,
      raw_fulfilled_quantity=expected.raw_fulfilled_quantity,shipped_quantity=expected.shipped_quantity,
      raw_shipped_quantity=expected.raw_shipped_quantity,updated_at=expected.updated_at
      from jsonb_populate_recordset(null::order_item,(select effect->'order_items' from merchant_order_dispatch where id=?)) expected
      where target.id=expected.id`,
      [dispatch.id],
    );
    await trx.raw(
      `update inventory_level target set stocked_quantity=expected.stocked_quantity,
      raw_stocked_quantity=expected.raw_stocked_quantity,reserved_quantity=expected.reserved_quantity,
      raw_reserved_quantity=expected.raw_reserved_quantity,updated_at=expected.updated_at
      from jsonb_populate_recordset(null::inventory_level,(select jsonb_agg(level->'after') from merchant_order_dispatch d,
        jsonb_array_elements(d.effect->'levels') level where d.id=?)) expected where target.id=expected.id`,
      [dispatch.id],
    );
    await trx.raw(
      `update reservation_item target set deleted_at=expected.deleted_at,updated_at=expected.updated_at
      from jsonb_populate_recordset(null::reservation_item,(select effect->'reservations' from merchant_order_dispatch where id=?)) expected
      where target.id=expected.id`,
      [dispatch.id],
    );
    // No external side effect: a crash before commit rolls everything back; replay after commit returns the same fulfillment.
    return {
      state: "shipped",
      fulfillment_id: dispatch.effect.fulfillment.id,
      replay: false,
    };
  });
}
