const assert = require("node:assert/strict");
module.exports = async function ({
  container,
  gateway,
  orders,
  setLost,
  posts,
}) {
  const { ContainerRegistrationKeys } = require("@medusajs/framework/utils"),
    db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION),
    base = process.env.CHECKOUT_MERCHANT_MODULE_ROOT,
    lib = (n) => require(base + "/lib/order-operations/" + n + ".js");
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  process.env.MERCHANT_PARTIAL_REFUNDS_ENABLED = "true";
  process.env.MERCHANT_RETURNS_ENABLED = "true";
  const { recordReturn } = lib("returns"),
    { admitPartialRefund, executePartialRefund, reconcilePartialRefund } =
      lib("partial-refund");
  let serial = 10000;
  for (let mode = 0; mode < orders.length; mode++) {
    const value = orders[mode],
      orderId = value.order.id;
    const payment = await db("payment").where({ id: value.p.id }).first(),
      captures = await db("capture")
        .where({ payment_id: payment.id })
        .orderBy("id"),
      levels = await db("inventory_level").orderBy("id");
    const line = await db("order_item").where({ order_id: orderId }).first(),
      fallbackRequest = (serial++).toString(16).padStart(32, "0");
    let request = fallbackRequest;
    const customerOrders = require(base + "/lib/customer-orders.js");
    const detailFor = () =>
      customerOrders.readCustomerOrder(container, value.customer_id, orderId);
    async function checkRefund(status) {
      if (!value.customer_id) return;
      const detail = await detailFor();
      assert.equal(detail.refunds.length, 1);
      assert.equal(detail.refunds[0].status, status);
      assert.equal(Number(detail.refunds[0].amount), 11);
      assert.equal(detail.return_requests_enabled, false);
      assert.equal(detail.shipping_status, "shipped");
      assert.ok(!JSON.stringify(detail).includes("credential_version_id"));
    }

    if (value.customer_id) {
      process.env.CUSTOMER_RETURNS_ENABLED = "true";
      const customerOrders = require(base + "/lib/customer-orders.js");
      const detail = await customerOrders.readCustomerOrder(
        container,
        value.customer_id,
        orderId,
      );
      assert.equal(detail.return_requests_enabled, true);
      assert.equal(detail.shipping_status, "shipped");
      assert.equal(
        detail.items.find((i) => i.id === line.item_id)
          .available_return_quantity,
        Number(line.shipped_quantity),
      );
      const submitted = await customerOrders.requestCustomerReturn(
        container,
        value.customer_id,
        orderId,
        { line_item_id: line.item_id, quantity: 1 },
      );
      request = submitted.id;
      assert.equal(
        (
          await customerOrders.requestCustomerReturn(
            container,
            value.customer_id,
            orderId,
            { line_item_id: line.item_id, quantity: 1 },
          )
        ).replay,
        true,
      );
      await assert.rejects(
        customerOrders.requestCustomerReturn(
          container,
          "cus_otherOwner",
          orderId,
          { line_item_id: line.item_id, quantity: 1 },
        ),
      );
      await assert.rejects(
        customerOrders.requestCustomerReturn(
          container,
          value.customer_id,
          orderId,
          { line_item_id: line.item_id, quantity: 3 },
        ),
      );
      assert.equal(
        (await db("merchant_return_event").where({ order_id: orderId })).length,
        0,
      );
      assert.deepEqual(await db("inventory_level").orderBy("id"), levels);
      const inbox = await lib("returns").readReturns(container);
      assert.ok(
        inbox.orders
          .find((o) => o.id === orderId)
          .customer_requests.some((r) => r.id === request),
      );
    }
    let inspection;
    for (const action of ["request", "approve", "inspect"])
      inspection = await recordReturn(container, "user_synthetic", orderId, {
        action,
        request_id: request,
        command_id: (serial++).toString(16).padStart(32, "0"),
        revision: (
          await db.raw("select merchant_return_revision(?) revision", [orderId])
        ).rows[0].revision,
        password: "synthetic",
        mfa_code: "",
        confirmation: "record_physical_return_no_money_or_stock",
        items: [
          {
            line_item_id: line.item_id,
            quantity: 1,
            ...(action === "inspect" ? { restockable: 0, damaged: 1 } : {}),
          },
        ],
      });
    if (value.customer_id) {
      const detail = await detailFor();
      assert.deepEqual(
        detail.returns.map((e) => e.action),
        ["request", "approve", "inspect"],
      );
      assert.deepEqual(detail.returns[2].items, [
        { line_item_id: line.item_id, quantity: 1, restockable: 0, damaged: 1 },
      ]);
      assert.equal(detail.return_requests_enabled, false);
    }
    const command = {
      inspection_id: inspection.id,
      revision: (
        await db.raw("select merchant_partial_refund_revision(?) revision", [
          orderId,
        ])
      ).rows[0].revision,
      command_id: (serial++).toString(16).padStart(32, "0"),
      password: "synthetic",
      mfa_code: "",
      confirmation: "refund_inspected_units_original_account",
    };
    const admitted = await admitPartialRefund(
      container,
      "user_synthetic",
      orderId,
      command,
    );
    assert.equal(
      (await admitPartialRefund(container, "user_synthetic", orderId, command))
        .replay,
      true,
    );
    await checkRefund("processing");
    if (gateway === "moyasar")
      await assert.rejects(
        db("merchant_regional_partial_refund_receipt").insert({
          refund_id: admitted.id,
          session_id: payment.payment_session_id,
          provider_id: "pp_moyasar_moyasar",
          payment_id: payment.data.payment_id,
          amount_minor: "1100",
          currency: "sar",
          request_hash: "0".repeat(64),
        }),
        /dispatched Moyasar response receipt/,
      );
    setLost(mode === 1 ? value.remoteId : null);
    if (mode === 2)
      await db.raw(
        "create function synthetic_regional_partial_crash() returns trigger language plpgsql as $$begin raise exception 'synthetic regional partial accounting crash';end $$;create constraint trigger synthetic_regional_partial_crash after insert on merchant_partial_refund_effect deferrable initially deferred for each row execute function synthetic_regional_partial_crash()",
      );
    if (mode === 2) {
      await assert.rejects(
        executePartialRefund(container, admitted.id),
        /synthetic regional partial accounting crash/,
      );
      assert.ok(
        await db("merchant_partial_refund_confirmation")
          .where({ id: admitted.id })
          .first(),
      );
      assert.equal(
        Number(
          (
            await db("refund")
              .where({ payment_id: payment.id })
              .count("* as n")
              .first()
          ).n,
        ),
        0,
      );
      await checkRefund("accounting_pending");
      await db.raw(
        "drop trigger synthetic_regional_partial_crash on merchant_partial_refund_effect;drop function synthetic_regional_partial_crash()",
      );
    } else {
      const state = await executePartialRefund(container, admitted.id);
      assert.equal(state.state, mode === 0 ? "refunded" : "unknown");
    }
    await checkRefund(
      mode === 0
        ? "recorded"
        : mode === 1
          ? "review_required"
          : "accounting_pending",
    );
    if (gateway === "moyasar" && mode === 0)
      await assert.rejects(
        db("merchant_regional_partial_refund_receipt")
          .where({ refund_id: admitted.id })
          .update({ amount_minor: "1" }),
      );
    assert.equal(posts(value.remoteId), 1);
    await Promise.all(
      [1, 2, 3].map(() => executePartialRefund(container, admitted.id)),
    );
    assert.equal(posts(value.remoteId), 1);
    process.env.MERCHANT_PARTIAL_REFUNDS_ENABLED = "false";
    const recovered = await reconcilePartialRefund(container, admitted.id);
    assert.equal(recovered.state, mode === 1 ? "review_required" : "refunded");
    await checkRefund(mode === 1 ? "review_required" : "recorded");
    await reconcilePartialRefund(container, admitted.id);
    assert.equal(posts(value.remoteId), 1);
    const summary = await db("order_summary")
      .where({ order_id: orderId })
      .first();
    assert.equal(Number(summary.totals.refunded_total), mode === 1 ? 0 : 11);
    assert.equal(
      Number(
        (
          await db("refund")
            .where({ payment_id: payment.id })
            .count("* as n")
            .first()
        ).n,
      ),
      mode === 1 ? 0 : 1,
    );
    process.env.MERCHANT_PARTIAL_REFUNDS_ENABLED = "true";
    await assert.rejects(
      admitPartialRefund(container, "user_synthetic", orderId, {
        ...command,
        command_id: (serial++).toString(16).padStart(32, "0"),
        revision: (
          await db.raw("select merchant_partial_refund_revision(?) revision", [
            orderId,
          ])
        ).rows[0].revision,
      }),
      /only one refund/,
    );
    assert.deepEqual(
      await db("payment").where({ id: payment.id }).first(),
      payment,
    );
    assert.deepEqual(
      await db("capture").where({ payment_id: payment.id }).orderBy("id"),
      captures,
    );
    assert.deepEqual(await db("inventory_level").orderBy("id"), levels);
  }
  setLost(null);
  console.log(
    "Native " +
      gateway +
      " partial refunds PASS: original pinned account after selection/credential rotation -> one inspected 11 of 22 refund; durable receipt -> accounting; lost response WITHOUT receipt remains review/no retry despite remote aggregate; accounting crash recovers after disable without another POST; second command rejected; no stock/capture/payment effects. Synthetic HTTP only.",
  );
};
