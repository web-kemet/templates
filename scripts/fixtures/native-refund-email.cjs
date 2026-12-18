// Disposable native schema ONLY. Consume confirmed refund accounting; mock email HTTP.
const assert = require("node:assert/strict");
module.exports = async function ({
  container,
  db,
  orderId,
  expected = true,
  mode = "accepted",
}) {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  const base = process.env.CHECKOUT_MERCHANT_MODULE_ROOT;
  const { dispatchRefundEmail } = require(base + "/lib/order-email/refund.js");
  const o = await db("order").where({ id: orderId }).first();
  assert.ok(o);
  if (expected) {
    const refunds = await db("refund as f")
      .join("payment as p", "p.id", "f.payment_id")
      .join(
        "order_payment_collection as l",
        "l.payment_collection_id",
        "p.payment_collection_id",
      )
      .where("l.order_id", orderId)
      .whereNull("f.deleted_at")
      .select("f.id");
    if (refunds.length) {
      const { generateMovementReport } = require(
        base + "/lib/merchant-movement-report.js",
      );
      const report = await generateMovementReport(container, {
        format: "csv",
        dataset: "movements",
      });
      for (const refund of refunds)
        assert.ok(report.content.toString().includes(refund.id));
      assert.ok(report.content.toString().includes("payment-movements-v1"));
    }
  }

  const settings = {
    MERCHANT_EMAIL_PROVIDER: "brevo",
    ORDER_EMAIL_ENABLED: "true",
    ORDER_REFUND_EMAIL_ENABLED: "true",
    ORDER_REFUND_EMAIL_START_AT: new Date(o.created_at).toISOString(),
    ORDER_EMAIL_START_AT: "2020-01-01T00:00:00.000Z",
    ORDER_EMAIL_STORE_NAME: "Synthetic native store",
    MERCHANT_TEST_CHECKOUT_ENABLED: "true",
    PAYMENT_CHECKOUT_STAGE: "isolated-staging",
    BREVO_API_KEY: "synthetic-native-email-only",
    MERCHANT_EMAIL_FROM: "sender@example.test",
  };
  const prior = Object.fromEntries(
      Object.keys(settings).map((k) => [k, process.env[k]]),
    ),
    oldFetch = globalThis.fetch;
  Object.assign(process.env, settings);
  let sends = 0;
  try {
    globalThis.fetch = async (url, options) => {
      if (url !== "https://api.brevo.com/v3/smtp/email")
        return oldFetch(url, options);
      assert.ok(expected, "pending/uncommitted refund must not send a notice");
      assert.ok(
        await db("merchant_refund_email")
          .where({ order_id: orderId, state: "unknown" })
          .first(),
      );
      const body = JSON.parse(options.body);
      assert.ok(body.textContent.includes("Full refund recorded:"));
      sends++;
      if (mode === "lost-response")
        throw Error("synthetic lost email response");
      return new Response("{}", { status: 201 });
    };
    if (expected) {
      const cutoff = process.env.ORDER_REFUND_EMAIL_START_AT;
      process.env.ORDER_REFUND_EMAIL_START_AT = "2099-01-01T00:00:00.000Z";
      assert.equal((await dispatchRefundEmail(container)).state, "idle");
      assert.equal(sends, 0);
      process.env.ORDER_REFUND_EMAIL_START_AT = cutoff;
      await assert.rejects(
        db("merchant_refund_email").insert({
          order_id: orderId,
          refund_id: (
            await db("merchant_order_refund")
              .where({ order_id: orderId })
              .first()
          ).id,
          state: "unknown",
          source_hash: "a".repeat(64),
          message_hash: "b".repeat(64),
        }),
      );
    }
    if (mode === "lost-ack")
      await db.raw(
        `create function synthetic_email_ack_loss() returns trigger language plpgsql as $$ begin raise exception 'synthetic email ack loss';end $$;create trigger synthetic_email_ack_loss before update on merchant_refund_email for each row execute function synthetic_email_ack_loss()`,
      );
    const results = await Promise.all([
      dispatchRefundEmail(container),
      dispatchRefundEmail(container),
    ]);
    assert.equal(
      results.filter((r) => r.state === "accepted").length,
      expected && mode === "accepted" ? 1 : 0,
    );
    if (mode === "lost-ack")
      await db.raw(
        "drop trigger synthetic_email_ack_loss on merchant_refund_email;drop function synthetic_email_ack_loss()",
      );
    assert.equal(sends, expected ? 1 : 0);
    await dispatchRefundEmail(container);
    assert.equal(sends, expected ? 1 : 0);
    if (expected) {
      const journal = await db("merchant_refund_email")
        .where({ order_id: orderId })
        .first();
      assert.equal(journal.state, mode === "accepted" ? "accepted" : "unknown");
      await assert.rejects(
        db("merchant_refund_email").where({ order_id: orderId }).del(),
      );
      await assert.rejects(
        db("merchant_refund_email")
          .where({ order_id: orderId })
          .update({ source_hash: "a".repeat(64) }),
      );
      const native = await db("notification")
        .where({ idempotency_key: `refund-result-v1:${orderId}` })
        .first();
      if (mode === "accepted") assert.equal(native.status, "success");
      assert.equal(native.provider_id, "brevo");
      console.log(
        "Refund/cancellation notice PASS: committed confirmed effect; mode=" +
          mode +
          "; concurrent/repeated ticks no resend; synthetic only",
      );
    }
  } finally {
    globalThis.fetch = oldFetch;
    for (const [k, v] of Object.entries(prior)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
};
