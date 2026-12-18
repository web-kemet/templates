// Called only with an existing shipped native fixture in the disposable schema.
const assert = require("node:assert/strict");
module.exports = async function ({ container, orderId, install = true }) {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  const { ContainerRegistrationKeys } = require("@medusajs/framework/utils"),
    db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION),
    base = process.env.CHECKOUT_MERCHANT_MODULE_ROOT,
    lib = (n) => require(base + "/lib/order-operations/" + n + ".js");
  process.env.MERCHANT_ORDER_DELIVERY_ENABLED = "true";
  if (install)
    await db.transaction((trx) =>
      lib("delivery-guards").installDeliveryGuards(trx),
    );
  const { readDeliveries, confirmDelivery } = lib("delivery");
  const view = (await readDeliveries(container)).orders.find(
    (o) => o.id === orderId,
  );
  assert.ok(view?.revision, "Fully shipped captured fixture must be eligible");
  const command = { command_id: "9".repeat(32), revision: view.revision };
  const stock = await db("inventory_level").select("*").orderBy("id"),
    transactions = await db("order_transaction")
      .where({ order_id: orderId })
      .orderBy("id");
  await assert.rejects(
    confirmDelivery(container, "user_synthetic", orderId, {
      ...command,
      revision: "0".repeat(64),
    }),
    /reload/,
  );
  await assert.rejects(
    db("merchant_order_delivery").insert({
      id: "forged",
      order_id: orderId,
      actor_id: "user_synthetic",
      ...command,
      created_at: new Date(),
      effect: {},
    }),
    /Delivery fulfillment changed/,
  );
  await db.raw(
    `create function synthetic_delivery_crash() returns trigger language plpgsql as $$ begin raise exception 'synthetic delivery crash';end $$;create constraint trigger synthetic_delivery_crash after insert on merchant_order_delivery deferrable initially deferred for each row execute function synthetic_delivery_crash()`,
  );
  await assert.rejects(
    confirmDelivery(container, "user_synthetic", orderId, command),
    /synthetic delivery crash/,
  );
  assert.equal(
    (await db("merchant_order_delivery").where({ order_id: orderId })).length,
    0,
  );
  await db.raw(
    "drop trigger synthetic_delivery_crash on merchant_order_delivery;drop function synthetic_delivery_crash()",
  );
  const results = await Promise.all(
    Array.from({ length: 3 }, () =>
      confirmDelivery(container, "user_synthetic", orderId, command),
    ),
  );
  assert.equal(results.filter((r) => !r.replay).length, 1);
  for (const row of await db("order_item").where({ order_id: orderId }))
    assert.equal(row.delivered_quantity, row.quantity);
  const link = await db("order_fulfillment")
    .where({ order_id: orderId })
    .first();
  assert.ok(
    (await db("fulfillment").where({ id: link.fulfillment_id }).first())
      .delivered_at,
  );
  assert.deepEqual(
    await db("inventory_level").select("*").orderBy("id"),
    stock,
  );
  assert.deepEqual(
    await db("order_transaction").where({ order_id: orderId }).orderBy("id"),
    transactions,
  );
  await assert.rejects(
    confirmDelivery(container, "user_synthetic", orderId, {
      ...command,
      command_id: "8".repeat(32),
    }),
    /already recorded/,
  );
  await assert.rejects(
    db("fulfillment")
      .where({ id: link.fulfillment_id })
      .update({ delivered_at: null }),
    /Delivery fulfillment changed|Dispatch fulfillment changed/,
  );
  await assert.rejects(
    db("order_item")
      .where({ order_id: orderId })
      .update({ delivered_quantity: 0 }),
    /Delivery counters changed|Dispatch order counters changed/,
  );
  await assert.rejects(
    db("merchant_order_delivery").where({ order_id: orderId }).delete(),
    /append-only/,
  );
  assert.ok(
    (await readDeliveries(container)).orders.find((o) => o.id === orderId)
      .delivered_at,
  );
  console.log(
    "Native delivery PASS: exact native delivery timestamps/counters; stale, missing-effect and tamper rejection; deferred crash rollback; concurrent replay; stock and payment accounting unchanged.",
  );
};
