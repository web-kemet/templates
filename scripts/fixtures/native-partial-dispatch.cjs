const assert = require("node:assert/strict");
module.exports = async function ({ container }) {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  const { ContainerRegistrationKeys } = require("@medusajs/framework/utils"),
    db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION),
    base = process.env.CHECKOUT_MERCHANT_MODULE_ROOT,
    lib = (n) => require(base + "/lib/order-operations/" + n + ".js");
  process.env.MERCHANT_PARTIAL_DISPATCH_ENABLED = "true";
  const deliveryHistory = await db("merchant_order_delivery")
    .select("*")
    .orderBy("id");
  await db.transaction((trx) =>
    lib("delivery-guards").installDeliveryGuards(trx, { upgrade: true }),
  );
  assert.deepEqual(
    await db("merchant_order_delivery").select("*").orderBy("id"),
    deliveryHistory,
  );
  await db.transaction((trx) =>
    lib("partial-dispatch-guards").installPartialDispatchGuards(trx),
  );
  const { readPartialDispatches, dispatchSelectedItems } =
    lib("partial-dispatch");
  const eligible = (await readPartialDispatches(container)).orders;
  const order = eligible.find(
    (o) => o.revision && o.lines.some((l) => Number(l.quantity) >= 2),
  );
  assert.ok(
    order,
    "Existing guarded native fixture with quantity >=2 required",
  );
  await require("./native-order-reviews.cjs")({ container, orderId: order.id });
  order.revision = (await readPartialDispatches(container)).orders.find(
    (o) => o.id === order.id,
  ).revision;
  const line = order.lines.find((l) => Number(l.quantity) >= 2),
    actor = "user_synthetic";
  const a = await db("gateway_admission_accounting")
    .where({ order_id: order.id })
    .first();
  const c = await db("gateway_admission_inventory")
    .where({ admission_id: a.admission_id, line_item_id: line.id })
    .first();
  const before = await db("inventory_level")
    .where({
      inventory_item_id: c.inventory_item_id,
      location_id: c.location_id,
    })
    .first();
  const transactions = await db("order_transaction")
    .where({ order_id: order.id })
    .orderBy("id");
  const initialOperationView = (
    await lib("service").readOrderOperations(container)
  ).orders.find((o) => o.order_id === order.id);
  const command = {
    command_id: "1".repeat(32),
    revision: order.revision,
    confirmation: "confirm_selected_items_manually_shipped",
    password: "synthetic",
    mfa_code: "",
    items: [{ line_item_id: line.id, quantity: 1 }],
  };
  await assert.rejects(
    dispatchSelectedItems(container, actor, order.id, {
      ...command,
      revision: "0".repeat(64),
    }),
    /reload/,
  );
  await assert.rejects(
    dispatchSelectedItems(container, actor, order.id, {
      ...command,
      items: [{ line_item_id: line.id, quantity: 1000000 }],
    }),
    /exceeds/,
  );
  await assert.rejects(
    dispatchSelectedItems(container, actor, order.id, {
      ...command,
      items: [{ line_item_id: "ordli_foreign", quantity: 1 }],
    }),
    /exceeds/,
  );
  await assert.rejects(
    db("merchant_partial_dispatch").insert({
      id: "forged",
      order_id: order.id,
      actor_id: actor,
      command_id: command.command_id,
      revision: order.revision,
      selection: JSON.stringify(command.items),
      created_at: new Date(),
      transaction_id: 0,
      effect: {},
    }),
    /Partial dispatch fulfillment changed/,
  );
  await db.raw(
    `create function synthetic_partial_crash() returns trigger language plpgsql as $$ begin raise exception 'synthetic partial crash';end $$;create constraint trigger synthetic_partial_crash after insert on merchant_partial_dispatch deferrable initially deferred for each row execute function synthetic_partial_crash()`,
  );
  await assert.rejects(
    dispatchSelectedItems(container, actor, order.id, command),
    /synthetic partial crash/,
  );
  assert.equal(
    (await db("merchant_partial_dispatch").where({ order_id: order.id }))
      .length,
    0,
  );
  assert.deepEqual(
    await db("inventory_level").where({ id: before.id }).first(),
    before,
  );
  await db.raw(
    "drop trigger synthetic_partial_crash on merchant_partial_dispatch;drop function synthetic_partial_crash()",
  );
  const results = await Promise.all(
    Array.from({ length: 3 }, () =>
      dispatchSelectedItems(container, actor, order.id, command),
    ),
  );
  assert.equal(results.filter((r) => !r.replay).length, 1);
  const middle = await db("inventory_level").where({ id: before.id }).first();
  assert.equal(
    Number(middle.stocked_quantity),
    Number(before.stocked_quantity) - 1,
  );
  assert.equal(
    Number(middle.reserved_quantity),
    Number(before.reserved_quantity) - 1,
  );
  const reservation = await db("reservation_item")
    .where({ id: c.reservation_id })
    .first();
  assert.equal(reservation.deleted_at, null);
  assert.equal(Number(reservation.quantity), Number(line.quantity) - 1);
  assert.equal(
    reservation.raw_quantity.value,
    String(Number(line.quantity) - 1),
  );
  await assert.rejects(
    dispatchSelectedItems(container, actor, order.id, {
      ...command,
      items: [{ line_item_id: line.id, quantity: 2 }],
    }),
    /identity conflict/,
  );
  await assert.rejects(
    dispatchSelectedItems(container, actor, order.id, {
      ...command,
      command_id: "2".repeat(32),
    }),
    /reload/,
  );
  await assert.rejects(
    lib("manual-dispatch").dispatchPaidOrder(container, actor, order.id, {
      command_id: "2".repeat(32),
      revision: (
        await lib("service").readOrderOperations(container)
      ).orders.find((o) => o.order_id === order.id).revision,
    }),
    /untouched/,
  );
  await assert.rejects(
    db("order_item")
      .where({ order_id: order.id })
      .update({ shipped_quantity: 0 }),
    /Partial dispatch counters changed/,
  );
  await assert.rejects(
    db("reservation_item")
      .where({ id: c.reservation_id })
      .update({ quantity: 0 }),
    /protected/,
  );
  const partialOperationView = (
    await lib("service").readOrderOperations(container)
  ).orders.find((o) => o.order_id === order.id);
  assert.equal(partialOperationView.lifecycle_state, "partially_shipped");
  assert.notEqual(partialOperationView.revision, initialOperationView.revision);
  await assert.rejects(
    lib("service").requestOrderOperation(container, actor, order.id, {
      kind: "cancel",
      command_id: "8".repeat(32),
      revision: initialOperationView.revision,
    }),
    /Reload/,
  );
  await assert.rejects(
    db("inventory_level")
      .where({ id: before.id })
      .update({
        reserved_quantity: 0,
        raw_reserved_quantity: JSON.stringify({ value: "0", precision: 20 }),
      }),
    /Admission inventory level protected/,
  );
  const current = (await readPartialDispatches(container)).orders.find(
    (o) => o.id === order.id,
  );
  const second = {
    ...command,
    command_id: "3".repeat(32),
    revision: current.revision,
    items: current.lines
      .filter((l) => Number(l.quantity) > Number(l.shipped_quantity))
      .map((l) => ({
        line_item_id: l.id,
        quantity: Number(l.quantity) - Number(l.shipped_quantity),
      })),
  };
  await dispatchSelectedItems(container, actor, order.id, second);
  for (const i of await db("order_item").where({ order_id: order.id }))
    assert.equal(i.shipped_quantity, i.quantity);
  assert.ok(
    (await db("reservation_item").where({ id: c.reservation_id }).first())
      .deleted_at,
  );
  assert.equal(
    (await db("order_fulfillment").where({ order_id: order.id })).length,
    2,
  );
  assert.deepEqual(
    await db("order_transaction").where({ order_id: order.id }).orderBy("id"),
    transactions,
  );
  assert.equal(
    (await readPartialDispatches(container)).orders.find(
      (o) => o.id === order.id,
    ).revision,
    null,
  );
  await assert.rejects(
    db("merchant_partial_dispatch").where({ order_id: order.id }).delete(),
    /append-only/,
  );
  assert.equal(
    (await lib("service").readOrderOperations(container)).orders.find(
      (o) => o.order_id === order.id,
    ).lifecycle_state,
    "shipped",
  );
  await require("./native-order-delivery.cjs")({
    container,
    orderId: order.id,
    install: false,
  });
  console.log(
    "Native partial dispatch PASS: real guarded paid order -> selected quantity -> live residual reservation -> second shipment/full release; exact stock changes; stale/over/foreign/replay/forgery rejection; forced deferred crash rolls back; payment accounting unchanged.",
  );
};
