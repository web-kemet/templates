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
  const owner = await db("order").where({ id: orderId }).first("customer_id");
  async function checkCustomerShipping(status) {
    if (!owner.customer_id) return;
    const detail = await require(
      base + "/lib/customer-orders.js",
    ).readCustomerOrder(container, owner.customer_id, orderId);
    assert.equal(detail.shipping_status, status);
  }
  await checkCustomerShipping("not_shipped");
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
  await checkCustomerShipping("partially_shipped");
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
  // Roll back physical-return acceptance so downstream original full-refund fixture remains unchanged.
  await assert.rejects(
    db.transaction(async (trx) => {
      const scope = {
        resolve: (key) =>
          key === ContainerRegistrationKeys.PG_CONNECTION
            ? trx
            : container.resolve(key),
      };
      process.env.MERCHANT_RETURNS_ENABLED = "true";
      const { readReturns, recordReturn } = lib("returns");
      const revision = async () =>
        (
          await trx.raw("select merchant_return_revision(?) revision", [
            orderId,
          ])
        ).rows[0].revision;
      let serial = 200;
      const make = async (action, items, request = "a".repeat(32)) => ({
        action,
        items,
        request_id: request,
        command_id: (serial++).toString(16).padStart(32, "0"),
        revision: await revision(),
        password: "synthetic-only",
        mfa_code: "",
        confirmation: "record_physical_return_no_money_or_stock",
      });
      const items = [{ line_item_id: line.id, quantity: 1 }];
      const first = await make("request", items);
      const r = await recordReturn(scope, actor, orderId, first);
      assert.equal(
        (await recordReturn(scope, actor, orderId, first)).replay,
        true,
      );
      const rejectSafe = async (fn) => {
        await assert.rejects(
          trx.transaction(async (nested) =>
            fn({
              resolve: (key) =>
                key === ContainerRegistrationKeys.PG_CONNECTION
                  ? nested
                  : container.resolve(key),
            }),
          ),
        );
      };
      await rejectSafe((sc) =>
        recordReturn(sc, actor, orderId, {
          ...first,
          command_id: "f".repeat(32),
        }),
      );
      await rejectSafe(async (sc) =>
        recordReturn(
          sc,
          actor,
          orderId,
          await make(
            "request",
            [{ line_item_id: line.id, quantity: 2 }],
            "b".repeat(32),
          ),
        ),
      );
      await recordReturn(scope, actor, orderId, await make("approve", items));
      await rejectSafe(async (sc) =>
        recordReturn(sc, actor, orderId, await make("reject", items)),
      );
      await recordReturn(
        scope,
        actor,
        orderId,
        await make("inspect", [{ ...items[0], restockable: 1, damaged: 0 }]),
      );
      await rejectSafe(async (sc) =>
        recordReturn(
          sc,
          actor,
          orderId,
          await make("inspect", [{ ...items[0], restockable: 1, damaged: 0 }]),
        ),
      );
      await recordReturn(
        scope,
        actor,
        orderId,
        await make("request", items, "c".repeat(32)),
      );
      await recordReturn(
        scope,
        actor,
        orderId,
        await make("reject", items, "c".repeat(32)),
      );
      await recordReturn(
        scope,
        actor,
        orderId,
        await make("request", items, "d".repeat(32)),
      );
      assert.equal(
        Number(
          (
            await trx("merchant_return_event")
              .where({ order_id: orderId })
              .count("* as n")
              .first()
          ).n,
        ),
        6,
      );
      assert.equal(
        Number(
          (await trx("inventory_level").where({ id: level.id }).first())
            .stocked_quantity,
        ),
        Number(level.stocked_quantity) - 2,
      );
      await rejectSafe((sc) =>
        sc
          .resolve(ContainerRegistrationKeys.PG_CONNECTION)(
            "merchant_return_event",
          )
          .where({ id: r.id })
          .update({ action: "reject" }),
      );
      await rejectSafe((sc) =>
        sc
          .resolve(ContainerRegistrationKeys.PG_CONNECTION)
          .raw("truncate merchant_return_event"),
      );
      const { projectPartialRefundPreview } = lib("partial-refund-preview");
      const inspected = await trx("merchant_return_event")
        .where({ order_id: orderId, action: "inspect" })
        .first();
      const preview = await projectPartialRefundPreview(
        trx,
        orderId,
        inspected.id,
      );
      assert.equal(preview.execution_enabled, false);
      assert.equal(
        preview.amount_minor,
        String(
          BigInt(
            (
              await trx.raw(
                "select trim_scale(net_minor)::text net_minor from merchant_refund_lines(?)",
                [orderId],
              )
            ).rows[0].net_minor,
          ) / 2n,
        ),
      );
      assert.equal(preview.shipping_refund_minor, "0");
      assert.equal(preview.items[0].quantity, 1);
      assert.equal(
        preview.preview_hash,
        (await projectPartialRefundPreview(trx, orderId, inspected.id))
          .preview_hash,
      );
      assert.deepEqual(
        await trx("payment").where({ id: payment.id }).first(),
        payment,
      );
      process.env.MERCHANT_RETURN_RESTOCK_ENABLED = "true";
      const { restockReturn } = lib("returns");
      const inspection = await trx("merchant_return_event")
        .where({ order_id: orderId, action: "inspect" })
        .first();
      const restock = {
        inspection_id: inspection.id,
        revision: await revision(),
        command_id: "e".repeat(32),
        password: "synthetic-only",
        mfa_code: "",
        confirmation: "restock_inspected_restorable_units_original_point",
      };
      await rejectSafe((sc) => restockReturn(sc, actor, orderId, restock));
      await trx("merchant_return_restock_install")
        .insert({ version: 1 })
        .onConflict("version")
        .ignore();
      // Damaged-only inspection never grants a stock increment.
      await recordReturn(
        scope,
        actor,
        orderId,
        await make("approve", items, "d".repeat(32)),
      );
      const damaged = await recordReturn(
        scope,
        actor,
        orderId,
        await make(
          "inspect",
          [{ ...items[0], restockable: 0, damaged: 1 }],
          "d".repeat(32),
        ),
      );
      await rejectSafe(async (sc) =>
        restockReturn(sc, actor, orderId, {
          ...restock,
          inspection_id: damaged.id,
          revision: await revision(),
        }),
      );
      restock.revision = await revision();
      // A journal without its stock update must fail at the deferred commit barrier.
      await rejectSafe(async (sc) => {
        const nested = sc.resolve(ContainerRegistrationKeys.PG_CONNECTION);
        await nested("merchant_return_restock").insert({
          id: "untrusted",
          order_id: orderId,
          inspection_id: inspection.id,
          actor_id: actor,
          command_id: restock.command_id,
          revision: restock.revision,
          effect: "[]",
          transaction_id: 0,
          created_at: new Date(),
        });
        await nested.raw("set constraints all immediate");
      });
      await rejectSafe(async (sc) => {
        await restockReturn(sc, actor, orderId, restock);
        throw Error("synthetic restock crash");
      });
      assert.equal(
        Number(
          (
            await trx("merchant_return_restock")
              .where({ order_id: orderId })
              .count("* as n")
              .first()
          ).n,
        ),
        0,
      );
      const stocked = await restockReturn(scope, actor, orderId, restock);
      await trx.raw("set constraints all immediate");
      assert.equal(
        (await restockReturn(scope, actor, orderId, restock)).replay,
        true,
      );
      await rejectSafe((sc) =>
        restockReturn(sc, actor, orderId, {
          ...restock,
          command_id: "f".repeat(32),
          revision: "0".repeat(64),
        }),
      );
      assert.equal(
        Number(
          (await trx("inventory_level").where({ id: level.id }).first())
            .stocked_quantity,
        ),
        Number(level.stocked_quantity) - 1,
      );
      assert.equal(
        Number(
          (
            await trx("merchant_return_stock_effect")
              .where({ restock_id: stocked.id })
              .count("* as n")
              .first()
          ).n,
        ),
        1,
      );
      await rejectSafe((sc) =>
        sc
          .resolve(ContainerRegistrationKeys.PG_CONNECTION)(
            "merchant_return_restock",
          )
          .where({ id: stocked.id })
          .update({ effect: "[]" }),
      );
      process.env.MERCHANT_RETURN_RESTOCK_ENABLED = "false";
      assert.equal(
        (await restockReturn(scope, actor, orderId, restock)).replay,
        true,
      );
      process.env.MERCHANT_RETURN_RESTOCK_ENABLED = "true";
      throw Error("physical return acceptance rollback");
    }),
    /physical return acceptance rollback/,
  );
  await checkCustomerShipping("shipped");
  console.log(
    "Native physical returns PASS: bounded requests, approval/rejection, exactly-once inspection, immutable journal; exactly-once original-point restocking, damaged-only rejection, deferred missing-effect/crash rollback, disabled replay; no payment effects. Native conventional selected shipping PASS: original captured/pinned merchant payment -> atomic enrollment + selected quantity -> residual reservation -> second shipment; crash/duplicate/stale/over/tamper rejection; disabled new commands preserve history/replay; payment/captures/transactions unchanged.",
  );
};
