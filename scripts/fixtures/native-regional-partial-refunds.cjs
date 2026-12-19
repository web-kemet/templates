const assert = require("node:assert/strict");
module.exports = async function ({
  container,
  gateway,
  orders,
  setLost,
  posts,
  enableSequence,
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
  const lifecycleCutoff = new Date().toISOString();
  async function checkLifecycle(lose = false) {
    const { dispatchLifecycleEmail, lifecycleEventSql } = require(
      base + "/lib/customer-lifecycle-email.js",
    );
    const settings = {
      MERCHANT_EMAIL_PROVIDER: "brevo",
      CUSTOMER_LIFECYCLE_EMAIL_ENABLED: "true",
      CUSTOMER_LIFECYCLE_EMAIL_START_AT: lifecycleCutoff,
      ORDER_SHIPMENT_EMAIL_ENABLED: "false",
      ORDER_REFUND_EMAIL_ENABLED: "false",
      ORDER_EMAIL_STORE_NAME: "Synthetic native store",
      BREVO_API_KEY: "synthetic-native-email-only",
      MERCHANT_EMAIL_FROM: "sender@example.test",
    };
    const prior = Object.fromEntries(
        Object.keys(settings).map((k) => [k, process.env[k]]),
      ),
      oldFetch = globalThis.fetch;
    const events = (
      await db.raw(
        `with e as (${lifecycleEventSql}) select e.*,o.email,o.display_id,o.currency_code from e join "order" o on o.id=e.order_id where e.event_at>=? and o.no_notification=false and o.is_draft_order=false and o.deleted_at is null and not exists(select 1 from customer_lifecycle_notice n where n.id=e.id)`,
        [lifecycleCutoff],
      )
    ).rows;
    // Exercise the actual event query against native refund records, changing only
    // the read projection: no invalid monetary row is written into the ledger.
    for (const status of ["pending", "failed", "canceled", "succeeded"]) {
      const projected = lifecycleEventSql.replace(
        "from refund r join",
        "from (select (jsonb_populate_record(null::refund,to_jsonb(f)||jsonb_build_object('status',?::text))).* from refund f) r join",
      );
      const rows = (
        await db.raw(
          `select * from (${projected}) e where e.kind='refund_recorded'`,
          [status],
        )
      ).rows;
      assert.equal(
        rows.length,
        status === "succeeded"
          ? Number(
              (
                await db("refund")
                  .whereNull("deleted_at")
                  .count("* as n")
                  .first()
              ).n,
            )
          : 0,
      );
    }
    let sends = 0;
    const bodies = [];
    Object.assign(process.env, settings);
    try {
      globalThis.fetch = async (url, options) => {
        if (url !== "https://api.brevo.com/v3/smtp/email")
          return oldFetch(url, options);
        const body = JSON.parse(options.body);
        bodies.push(body);
        assert.ok(
          body.textContent.includes("This notice describes a recorded event"),
        );
        assert.ok(
          body.textContent.includes(
            "A return request is not an approval or refund",
          ),
        );
        sends++;
        if (lose && sends === 1)
          throw Error("synthetic lifecycle email response loss");
        return new Response("{}", { status: 201 });
      };
      for (let i = 0; i < events.length + 1; i++)
        await Promise.all([
          dispatchLifecycleEmail(container),
          dispatchLifecycleEmail(container),
        ]);
      assert.equal(sends, events.length);
      assert.equal((await dispatchLifecycleEmail(container)).state, "idle");
      assert.equal(sends, events.length);
      for (const event of events) {
        const notice = await db("customer_lifecycle_notice")
          .where({ id: event.id })
          .first();
        assert.equal(notice.order_id, event.order_id);
        const native = await db("notification")
          .where({ idempotency_key: "customer-lifecycle-v1:" + event.id })
          .first();
        assert.ok(native);
        assert.equal(native.resource_id, event.order_id);
        assert.equal(native.to, event.email);
        assert.equal(native.provider_id, "brevo");
        if (event.kind === "refund_recorded") {
          assert.ok(
            bodies.some(
              (b) =>
                b.subject.includes("Refund recorded") &&
                b.textContent.includes("Order #" + event.display_id) &&
                b.textContent.includes(event.currency_code.toUpperCase()) &&
                b.textContent.includes(
                  "does not guarantee bank settlement timing",
                ),
            ),
          );
        }
        await assert.rejects(
          db("customer_lifecycle_notice").where({ id: event.id }).del(),
          /cannot/,
        );
      }
      for (const value of orders) {
        const journey = (
          await db.raw(
            `select * from (${lifecycleEventSql}) e where e.order_id=?`,
            [value.order.id],
          )
        ).rows;
        for (const kind of [
          "sent",
          "return_requested",
          "return_approve",
          "return_inspect",
        ])
          assert.ok(
            journey.some((e) => e.kind === kind),
            "Missing lifecycle event: " + kind,
          );
        // Shipping predates the explicit rollout cutoff: no historical shipment replay.
        for (const event of journey.filter((e) => e.kind === "sent"))
          assert.equal(
            await db("customer_lifecycle_notice")
              .where({ id: event.id })
              .first(),
            undefined,
          );
        const commands = await db("merchant_partial_refund as r")
          .where({ "r.order_id": value.order.id })
          .whereNotExists(
            db("merchant_partial_refund_effect as e")
              .select(db.raw("1"))
              .whereRaw("e.id=r.id"),
          )
          .select("r.id");
        for (const command of commands)
          assert.equal(
            await db("customer_lifecycle_notice")
              .where({ id: "refund:ref_" + command.id })
              .first(),
            undefined,
          );
      }
      if (lose && events.length)
        assert.equal(
          (
            await db("customer_lifecycle_notice")
              .whereIn(
                "id",
                events.map((e) => e.id),
              )
              .where({ state: "unknown" })
          ).length,
          1,
        );
    } finally {
      globalThis.fetch = oldFetch;
      for (const [k, v] of Object.entries(prior)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
    console.log(
      "Integrated customer return/refund notices PASS: native services -> committed events -> Medusa notification -> synthetic Brevo; original order/recipient, per-event dedupe, uncertain monetary outcomes silent, lost email acknowledgement no resend.",
    );
  }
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
      const { lifecycleEventSql } = require(
        base + "/lib/customer-lifecycle-email.js",
      );
      assert.equal(
        (
          await db.raw(`select * from (${lifecycleEventSql}) e where e.id=?`, [
            "refund:ref_" + admitted.id,
          ])
        ).rows.length,
        0,
      );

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
  await checkLifecycle();
  if (gateway === "moyasar") {
    const sequence = lib("moyasar-sequential-refund-install");
    await db.transaction(sequence.installMoyasarSequentialRefundGuards);
    await assert.rejects(
      db.transaction(sequence.installMoyasarSequentialRefundGuards),
      /no reinstall/,
    );
    assert.equal(await sequence.moyasarSequentialRefundsInstalled(db), true);
    for (let index = 0; index < orders.length; index++) {
      const value = orders[index],
        orderId = value.order.id;
      const line = await db("order_item").where({ order_id: orderId }).first();
      const stock = await db("inventory_level").orderBy("id");
      const payment = await db("payment").where({ id: value.p.id }).first();
      let inspection;
      const request = (serial++).toString(16).padStart(32, "0");
      for (const action of ["request", "approve", "inspect"]) {
        inspection = await recordReturn(container, "user_synthetic", orderId, {
          action,
          request_id: request,
          command_id: (serial++).toString(16).padStart(32, "0"),
          revision: (
            await db.raw("select merchant_return_revision(?) revision", [
              orderId,
            ])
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
      if (index === 1) {
        await assert.rejects(
          admitPartialRefund(container, "user_synthetic", orderId, command),
          /Unresolved|receipt chain required/,
        );
        assert.equal(posts(value.remoteId), 1);
        continue;
      }
      process.env.MERCHANT_PARTIAL_REFUND_PREVIEW_ENABLED = "true";
      const preview = await lib("partial-refund-preview").previewPartialRefund(
        container,
        orderId,
        inspection.id,
      );
      assert.equal(preview.refund_command_limit, 99);
      assert.equal(preview.execution_available, true);
      assert.equal(preview.amount_minor, "1100");
      enableSequence(value.remoteId);
      const decisions = await Promise.allSettled(
        [1, 2, 3].map(() =>
          admitPartialRefund(container, "user_synthetic", orderId, command),
        ),
      );
      const admissions = decisions
        .filter((r) => r.status === "fulfilled")
        .map((r) => r.value);
      assert.equal(admissions.filter((r) => !r.replay).length, 1);
      const id = admissions[0].id;
      setLost(index === 2 ? value.remoteId : null);
      if (index === 0) {
        await db.raw(
          "create function synthetic_moyasar_sequence_crash() returns trigger language plpgsql as $$begin raise exception 'synthetic Moyasar sequence accounting crash';end $$;create constraint trigger synthetic_moyasar_sequence_crash after insert on merchant_partial_refund_effect deferrable initially deferred for each row execute function synthetic_moyasar_sequence_crash()",
        );
        await assert.rejects(
          executePartialRefund(container, id),
          /sequence accounting crash/,
        );
        assert.equal(
          (await lib("partial-refund").partialRefundState(container, id)).state,
          "accounting_pending",
        );
        await db.raw(
          "drop trigger synthetic_moyasar_sequence_crash on merchant_partial_refund_effect;drop function synthetic_moyasar_sequence_crash()",
        );
      } else {
        const result = await executePartialRefund(container, id);
        assert.equal(result.state, "unknown");
      }
      assert.equal(posts(value.remoteId), 2);
      await Promise.all(
        [1, 2, 3].map(() => executePartialRefund(container, id)),
      );
      process.env.MERCHANT_PARTIAL_REFUNDS_ENABLED = "false";
      const recovered = await reconcilePartialRefund(container, id);
      assert.equal(
        recovered.state,
        index === 2 ? "review_required" : "refunded",
      );
      assert.equal(posts(value.remoteId), 2);
      const receipts = await db("merchant_regional_partial_refund_receipt")
        .where({ session_id: payment.payment_session_id })
        .orderBy("created_at");
      assert.equal(receipts.length, index === 2 ? 1 : 2);
      if (index === 0) {
        assert.equal(receipts[1].prior_amount_minor, "1100");
        assert.equal(receipts[1].amount_minor, "1100");
      }
      const summary = await db("order_summary")
        .where({ order_id: orderId })
        .first();
      assert.equal(
        Number(summary.totals.refunded_total),
        index === 2 ? 11 : 22,
      );
      const detail = await require(
        base + "/lib/customer-orders.js",
      ).readCustomerOrder(container, value.customer_id, orderId);
      assert.deepEqual(
        detail.refunds.map((r) => r.status),
        index === 2
          ? ["recorded", "review_required"]
          : ["recorded", "recorded"],
      );
      assert.deepEqual(await db("inventory_level").orderBy("id"), stock);
      assert.deepEqual(
        await db("payment").where({ id: payment.id }).first(),
        payment,
      );
      process.env.MERCHANT_PARTIAL_REFUNDS_ENABLED = "true";
    }
    console.log(
      "Native Moyasar sequential refunds PASS: explicit upgrade preserving prior receipts; remaining inspected unit refunded after original command accounted; per-command receipt chain 0->1100->2200; concurrent replay posts once; uncertain first blocks second; lost second response stays review/no retry despite aggregate; owned customer statuses and no stock/payment changes. Synthetic HTTP only.",
    );
  }
  await checkLifecycle(true);
  setLost(null);
  console.log(
    "Native " +
      gateway +
      " partial refunds PASS: original pinned account after selection/credential rotation -> one inspected 11 of 22 refund; durable receipt -> accounting; lost response WITHOUT receipt remains review/no retry despite remote aggregate; accounting crash recovers after disable without another POST; second command rejected; no stock/capture/payment effects. Synthetic HTTP only.",
  );
};
