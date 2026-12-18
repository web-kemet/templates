// Disposable native schema ONLY. No payment calls: inspect already committed capture/accounting and mock email HTTP.
const assert = require("node:assert/strict");
module.exports = async function ({ container, db, orderId, expected = true }) {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  const base = process.env.CHECKOUT_MERCHANT_MODULE_ROOT;
  const { dispatchNativePaidEmail } = require(
    base + "/lib/order-email/native.js",
  );
  const o = await db("order").where({ id: orderId }).first();
  assert.ok(o);
  const settings = {
    MERCHANT_EMAIL_PROVIDER: "brevo",
    ORDER_EMAIL_ENABLED: "true",
    ORDER_NATIVE_EMAIL_ENABLED: "true",
    ORDER_NATIVE_EMAIL_START_AT: new Date(o.created_at).toISOString(),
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
      assert.ok(
        expected,
        "authorization/prepared order must not send a receipt",
      );
      assert.ok(
        await db("merchant_native_order_email")
          .where({ order_id: orderId, state: "unknown" })
          .first(),
      );
      const body = JSON.parse(options.body);
      assert.ok(body.textContent.includes("Original payment recorded:"));
      sends++;
      return new Response("{}", { status: 201 });
    };
    const results = await Promise.all([
      dispatchNativePaidEmail(container),
      dispatchNativePaidEmail(container),
    ]);
    assert.equal(
      results.filter((r) => r.state === "accepted").length,
      expected ? 1 : 0,
    );
    assert.equal(sends, expected ? 1 : 0);
    await dispatchNativePaidEmail(container);
    assert.equal(sends, expected ? 1 : 0);
    if (expected) {
      const journal = await db("merchant_native_order_email")
        .where({ order_id: orderId })
        .first();
      assert.equal(journal.state, "accepted");
      const native = await db("notification")
        .where({ idempotency_key: `paid-receipt-v1:${orderId}` })
        .first();
      assert.equal(native.status, "success");
      assert.equal(native.provider_id, "brevo");
      console.log(
        "Native captured-card email PASS: committed " +
          (await db("payment").where({ id: journal.payment_id }).first())
            .provider_id +
          " -> checked native accounting -> one Medusa notification; concurrent/repeated ticks no resend; synthetic email only",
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
