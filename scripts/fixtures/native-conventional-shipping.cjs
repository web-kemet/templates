// Native conventional merchant payment -> selected shipments -> existing delivery/refund acceptance.
const assert = require("node:assert/strict");
module.exports = async function ({ container, orderId }) {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  const { ContainerRegistrationKeys } = require("@medusajs/framework/utils"),
    db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION),
    base = process.env.CHECKOUT_MERCHANT_MODULE_ROOT,
    lib = (n) => require(base + "/lib/order-operations/" + n + ".js");
  process.env.MERCHANT_PARTIAL_DISPATCH_ENABLED = "true";
  process.env.MERCHANT_CONVENTIONAL_SHIPPING_ENABLED = "true";
  const { readPartialDispatches, dispatchSelectedItems } =
    lib("partial-dispatch");
  const order = (await readPartialDispatches(container)).orders.find(
    (o) => o.id === orderId,
  );
  assert.ok(
    order?.revision,
    "Captured conventional native order must be eligible",
  );
  const line = order.lines[0],
    actor = "user_synthetic";
  assert.equal(Number(line.quantity), 2);
  const reservation = await db("reservation_item")
    .where({ line_item_id: line.id })
    .whereNull("deleted_at")
    .first();
  const level = await db("inventory_level")
    .where({
      inventory_item_id: reservation.inventory_item_id,
      location_id: reservation.location_id,
    })
    .first();
  const payment = await db("payment as p")
    .join(
      "order_payment_collection as l",
      "l.payment_collection_id",
      "p.payment_collection_id",
    )
    .where({ "l.order_id": orderId })
    .select("p.*")
    .first();
  const captures = await db("capture")
      .where({ payment_id: payment.id })
      .orderBy("id"),
    transactions = await db("order_transaction")
      .where({ order_id: orderId })
      .orderBy("id");
  const command = {
    command_id: "4".repeat(32),
    revision: order.revision,
    items: [{ line_item_id: line.id, quantity: 1 }],
    password: "synthetic",
    mfa_code: "",
    confirmation: "confirm_selected_items_manually_shipped",
  };
  await assert.rejects(
    db.transaction(async (trx) => {
      await trx("payment")
        .where({ id: payment.id })
        .update({ captured_at: null });
      assert.equal(
        (
          await trx.raw("select gateway_partial_revision(?) revision", [
            orderId,
          ])
        ).rows[0].revision,
        null,
      );
      throw Error("synthetic ineligible capture rollback");
    }),
    /synthetic ineligible capture rollback/,
  );
  process.env.MERCHANT_CONVENTIONAL_SHIPPING_ENABLED = "false";
  await assert.rejects(
    dispatchSelectedItems(container, actor, orderId, command),
    /Conventional shipping unavailable/,
  );
  process.env.MERCHANT_CONVENTIONAL_SHIPPING_ENABLED = "true";
  await assert.rejects(
    db("merchant_conventional_shipping").insert({
      id: "forged",
      order_id: orderId,
      actor_id: actor,
      created_at: new Date(),
      completed_at: new Date(),
      funding: {},
      inventory: JSON.stringify([]),
    }),
    /requires committed shipment/,
  );
  await assert.rejects(
    dispatchSelectedItems(container, actor, orderId, {
      ...command,
      revision: "0".repeat(64),
    }),
    /reload/,
  );
  await assert.rejects(
    dispatchSelectedItems(container, actor, orderId, {
      ...command,
      items: [{ line_item_id: line.id, quantity: 3 }],
    }),
    /exceeds/,
  );
  assert.equal(
    (await db("merchant_conventional_shipping").where({ order_id: orderId }))
      .length,
    0,
  );
  await db.raw(
    `create function synthetic_conventional_ship_crash() returns trigger language plpgsql as $$ begin raise exception 'synthetic conventional ship crash';end $$;create constraint trigger synthetic_conventional_ship_crash after insert on merchant_partial_dispatch deferrable initially deferred for each row execute function synthetic_conventional_ship_crash()`,
  );
  await assert.rejects(
    dispatchSelectedItems(container, actor, orderId, command),
    /synthetic conventional ship crash/,
  );
  assert.equal(
    (await db("merchant_conventional_shipping").where({ order_id: orderId }))
      .length,
    0,
  );
  assert.deepEqual(
    await db("inventory_level").where({ id: level.id }).first(),
    level,
  );
  await db.raw(
    "drop trigger synthetic_conventional_ship_crash on merchant_partial_dispatch;drop function synthetic_conventional_ship_crash()",
  );
  const results = await Promise.all(
    Array.from({ length: 3 }, () =>
      dispatchSelectedItems(container, actor, orderId, command),
    ),
  );
  assert.equal(results.filter((r) => !r.replay).length, 1);
  assert.equal(
    Number(
      (await db("reservation_item").where({ id: reservation.id }).first())
        .quantity,
    ),
    1,
  );
  assert.equal(
    Number(
      (await db("inventory_level").where({ id: level.id }).first())
        .stocked_quantity,
    ),
    Number(level.stocked_quantity) - 1,
  );
  assert.equal(
    (await db("merchant_conventional_shipping").where({ order_id: orderId }))
      .length,
    1,
  );
  await assert.rejects(
    db("inventory_level")
      .where({ id: level.id })
      .update({
        reserved_quantity: 0,
        raw_reserved_quantity: JSON.stringify({ value: "0", precision: 20 }),
      }),
    /Shipping protected inventory floor/,
  );
  await assert.rejects(
    db("payment").where({ id: payment.id }).update({ amount: 1 }),
    /Shipping original payment changed|Shipping accounting graph changed/,
  );
  await assert.rejects(
    db("order_line_item")
      .where({ id: line.id })
      .update({
        unit_price: 1,
        raw_unit_price: JSON.stringify({ value: "1", precision: 20 }),
      }),
    /Shipping original quote changed/,
  );
  await assert.rejects(
    db("merchant_conventional_shipping").where({ order_id: orderId }).delete(),
    /append-only/,
  );
  process.env.MERCHANT_CONVENTIONAL_SHIPPING_ENABLED = "false";
  const disabled = (await readPartialDispatches(container)).orders.find(
    (o) => o.id === orderId,
  );
  assert.equal(disabled.revision, null);
  assert.equal(disabled.shipments.length, 1);
  const currentRevision = (
    await db.raw("select gateway_partial_revision(?) revision", [orderId])
  ).rows[0].revision;
  await assert.rejects(
    dispatchSelectedItems(container, actor, orderId, {
      ...command,
      command_id: "5".repeat(32),
      revision: currentRevision,
    }),
    /Conventional shipping unavailable/,
  );
  assert.equal(
    (await dispatchSelectedItems(container, actor, orderId, command)).replay,
    true,
  );
  process.env.MERCHANT_CONVENTIONAL_SHIPPING_ENABLED = "true";
  const current = (await readPartialDispatches(container)).orders.find(
    (o) => o.id === orderId,
  );
  assert.notEqual(current.revision, order.revision);
  await dispatchSelectedItems(container, actor, orderId, {
    ...command,
    command_id: "5".repeat(32),
    revision: current.revision,
  });
  assert.ok(
    (await db("reservation_item").where({ id: reservation.id }).first())
      .deleted_at,
  );
  assert.equal(
    (await db("order_fulfillment").where({ order_id: orderId })).length,
    2,
  );
  assert.equal(
    Number(
      (await db("inventory_level").where({ id: level.id }).first())
        .stocked_quantity,
    ),
    Number(level.stocked_quantity) - 2,
  );
  assert.deepEqual(
    await db("payment").where({ id: payment.id }).first(),
    payment,
  );
  assert.deepEqual(
    await db("capture").where({ payment_id: payment.id }).orderBy("id"),
    captures,
  );
  assert.deepEqual(
    await db("order_transaction").where({ order_id: orderId }).orderBy("id"),
    transactions,
  );
  console.log(
    "Native conventional selected shipping PASS: original captured/pinned merchant payment -> atomic enrollment + selected quantity -> residual reservation -> second shipment; crash/duplicate/stale/over/tamper rejection; disabled new commands preserve history/replay; payment/captures/transactions unchanged.",
  );
};
