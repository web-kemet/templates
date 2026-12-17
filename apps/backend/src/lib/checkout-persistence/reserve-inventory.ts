import { createHash } from "node:crypto";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
/**
 * Initial tracked, published, non-backorder inventory path. A single server-selected
 * warehouse must be linked to the order sales channel; no client allocation is trusted.
 * Explicit SQL updates the pinned native reservation/level effects atomically with the
 * commitment journal. This is not a fulfillment/stock-decrement or event outbox worker.
 * Native mutation guards and full lifecycle/event compatibility remain required.
 */
export async function reserveAdmissionInventory(
  trx: Knex.Transaction,
  admissionId: string,
  locationId: string,
) {
  if (
    trx?.isTransaction !== true ||
    !/^goa_[a-f0-9]{64}$/.test(admissionId) ||
    !/^sloc_[A-Za-z0-9]+$/.test(locationId)
  )
    throw Error("Invalid inventory admission identity");
  const { rows } = await trx.raw(
    "select current_setting('transaction_isolation') as isolation",
  );
  if (rows[0]?.isolation !== "read committed")
    throw Error("Inventory admission isolation unsupported");
  // Deliberately conservative global serialization versus noncooperating native writers.
  await trx.raw(
    "lock table product,product_variant,product_variant_inventory_item,sales_channel_stock_location,stock_location,inventory_item,inventory_level,reservation_item in share row exclusive mode",
  );
  const guards = await trx.raw(
    `select count(*)::integer as n from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace ns on ns.oid=c.relnamespace where ns.nspname=current_schema() and t.tgenabled='O' and ((c.relname='reservation_item' and t.tgname in ('gateway_inventory_reservation_guard','gateway_inventory_reservation_truncate')) or (c.relname='inventory_level' and t.tgname in ('gateway_inventory_level_guard','gateway_inventory_level_truncate')))`,
  );
  if (guards.rows[0]?.n !== 4)
    throw Error("Initial inventory guards unavailable");
  const bound = await trx("gateway_admission_order")
    .where({ admission_id: admissionId })
    .forUpdate()
    .first();
  if (!bound) throw Error("Bound order required for inventory");
  const order = await trx("order")
    .where({ id: bound.order_id })
    .whereNull("deleted_at")
    .first();
  const location = await trx("stock_location")
    .where({ id: locationId })
    .whereNull("deleted_at")
    .first();
  const channel = order?.sales_channel_id
    ? await trx("sales_channel_stock_location")
        .where({
          sales_channel_id: order.sales_channel_id,
          stock_location_id: locationId,
        })
        .whereNull("deleted_at")
    : [];
  if (!order || !location || channel.length !== 1)
    throw Error("Inventory location is not eligible for order channel");
  const lines = await trx("order_item as oi")
    .join("order_line_item as li", "li.id", "oi.item_id")
    .where({ "oi.order_id": order.id })
    .whereNull("oi.deleted_at")
    .whereNull("li.deleted_at")
    .select("li.id", "li.variant_id", "oi.quantity");
  if (!lines.length || lines.length > 200)
    throw Error("Invalid inventory order lines");
  let units = 0;
  for (const line of lines) {
    const variant = await trx("product_variant as v")
      .join("product as p", "p.id", "v.product_id")
      .where({
        "v.id": line.variant_id,
        "p.status": "published",
        "v.manage_inventory": true,
        "v.allow_backorder": false,
      })
      .whereNull("v.deleted_at")
      .whereNull("p.deleted_at")
      .select("v.id")
      .first();
    if (!variant)
      throw Error("Tracked published non-backorder variant required");
    const links = await trx("product_variant_inventory_item")
      .where({ variant_id: line.variant_id })
      .whereNull("deleted_at")
      .orderBy("inventory_item_id")
      .limit(101);
    if (!links.length || links.length > 100)
      throw Error("Invalid variant inventory mapping");
    for (const link of links) {
      const quantity = Number(line.quantity) * Number(link.required_quantity);
      if (!Number.isSafeInteger(quantity) || quantity <= 0)
        throw Error("Unsupported inventory component quantity");
      const item = await trx("inventory_item")
        .where({ id: link.inventory_item_id })
        .whereNull("deleted_at")
        .first();
      if (!item) throw Error("Inventory item unavailable");
      const existing = await trx("gateway_admission_inventory")
        .where({
          admission_id: admissionId,
          line_item_id: line.id,
          inventory_item_id: link.inventory_item_id,
        })
        .first();
      if (existing) {
        const reservation = await trx("reservation_item")
          .where({ id: existing.reservation_id })
          .whereNull("deleted_at")
          .first();
        if (
          existing.location_id !== locationId ||
          Number(existing.quantity) !== quantity ||
          !reservation ||
          reservation.line_item_id !== line.id ||
          reservation.inventory_item_id !== link.inventory_item_id ||
          reservation.location_id !== locationId ||
          Number(reservation.quantity) !== quantity
        )
          throw Error("Inventory commitment changed; requires review");
        units++;
        continue;
      }
      const level = await trx("inventory_level")
        .where({
          inventory_item_id: link.inventory_item_id,
          location_id: locationId,
        })
        .whereNull("deleted_at")
        .forUpdate()
        .first();
      if (!level) throw Error("Inventory level unavailable");
      const coherent = await trx.raw(
        `select (stocked_quantity>=reserved_quantity+?::numeric and reserved_quantity>=coalesce((select sum(quantity) from reservation_item where inventory_item_id=? and location_id=? and deleted_at is null),0) and (raw_stocked_quantity->>'value')::numeric=stocked_quantity and (raw_reserved_quantity->>'value')::numeric=reserved_quantity) as ok from inventory_level where id=?`,
        [quantity, link.inventory_item_id, locationId, level.id],
      );
      if (coherent.rows[0]?.ok !== true)
        throw Error("Insufficient or inconsistent inventory");
      const digest = createHash("sha256")
        .update(JSON.stringify([admissionId, line.id, link.inventory_item_id]))
        .digest("hex");
      const reservationId = `resitem_${digest}`;
      await trx("reservation_item").insert({
        id: reservationId,
        line_item_id: line.id,
        inventory_item_id: link.inventory_item_id,
        location_id: locationId,
        quantity,
        raw_quantity: JSON.stringify({
          value: String(quantity),
          precision: 20,
        }),
        allow_backorder: false,
        external_id: admissionId,
      });
      await trx.raw(
        `update inventory_level set reserved_quantity=reserved_quantity+?::numeric,raw_reserved_quantity=jsonb_build_object('value',(reserved_quantity+?::numeric)::text,'precision',20),updated_at=clock_timestamp() where id=?`,
        [quantity, quantity, level.id],
      );
      await trx("gateway_admission_inventory").insert({
        id: `gai_${digest}`,
        admission_id: admissionId,
        line_item_id: line.id,
        inventory_item_id: link.inventory_item_id,
        location_id: locationId,
        quantity,
        reservation_id: reservationId,
      });
      units++;
    }
  }
  const committed = await trx("gateway_admission_inventory").where({
    admission_id: admissionId,
  });
  if (committed.length !== units)
    throw Error("Inventory mapping changed; requires review");
  return {
    phase: "inventory_reserved" as const,
    admission_id: admissionId,
    reservations: units,
  };
}
