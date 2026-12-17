// Installed official provider contract tests. SDK calls are stubbed; no real payment/network.
const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve, dirname, join } = require("node:path");
const backendRequire = createRequire(resolve("apps/backend/package.json"));
const root = dirname(
  backendRequire.resolve("@medusajs/payment-stripe/package.json"),
);
const Provider = require(
  join(root, "dist/services/stripe-provider.js"),
).default;
const secret = "whsec_synthetic_for_official_provider_test_only";
const fixture = () =>
  new Provider(
    {},
    {
      apiKey: "sk_test_synthetic_no_network",
      webhookSecret: secret,
      automaticPaymentMethods: true,
      capture: true,
    },
  );

test("official Stripe initiates exact minor units with native session metadata/idempotency", async () => {
  const provider = fixture();
  let calls = 0;
  provider.stripe_.paymentIntents.create = async (body, options) => {
    calls++;
    assert.equal(body.amount, 2200);
    assert.equal(body.currency, "usd");
    assert.deepEqual(body.metadata, { session_id: "payses_native" });
    assert.deepEqual(body.automatic_payment_methods, { enabled: true });
    assert.equal(body.capture_method, "automatic");
    assert.equal(options.idempotencyKey, "payses_native");
    return {
      id: "pi_synthetic",
      status: "requires_payment_method",
      amount: 2200,
      currency: "usd",
      client_secret: "synthetic_scoped_checkout_secret",
    };
  };
  const result = await provider.initiatePayment({
    amount: "22",
    currency_code: "usd",
    data: { session_id: "payses_native" },
    context: { idempotency_key: "payses_native" },
  });
  assert.equal(result.id, "pi_synthetic");
  assert.equal(result.status, "pending");
  assert.equal(calls, 1);
});

test("official Stripe authorization retrieves state rather than accepting supplied success", async () => {
  const provider = fixture();
  let reads = 0;
  provider.stripe_.paymentIntents.retrieve = async (id) => {
    assert.equal(id, "pi_synthetic");
    reads++;
    return { id, status: "requires_action", currency: "usd", amount: 2200 };
  };
  const result = await provider.authorizePayment({
    data: { id: "pi_synthetic", status: "succeeded" },
  });
  assert.equal(result.status, "requires_more");
  assert.equal(reads, 1);
});

test("official Stripe refund/capture/cancel preserve native operation idempotency", async () => {
  const provider = fixture();
  const calls = [];
  provider.stripe_.refunds.create = async (body, options) => {
    calls.push("refund");
    assert.deepEqual(body, { amount: 550, payment_intent: "pi_synthetic" });
    assert.equal(options.idempotencyKey, "refund_operation");
    return { id: "re_synthetic" };
  };
  provider.stripe_.paymentIntents.capture = async (id, _body, options) => {
    calls.push("capture");
    assert.equal(id, "pi_synthetic");
    assert.equal(options.idempotencyKey, "capture_operation");
    return { id, status: "succeeded" };
  };
  provider.stripe_.paymentIntents.cancel = async (id, _body, options) => {
    calls.push("cancel");
    assert.equal(id, "pi_synthetic");
    assert.equal(options.idempotencyKey, "cancel_operation");
    return { id, status: "canceled" };
  };
  await provider.refundPayment({
    amount: "5.50",
    data: { id: "pi_synthetic", currency: "usd" },
    context: { idempotency_key: "refund_operation" },
  });
  await provider.capturePayment({
    data: { id: "pi_synthetic" },
    context: { idempotency_key: "capture_operation" },
  });
  await provider.cancelPayment({
    data: { id: "pi_synthetic" },
    context: { idempotency_key: "cancel_operation" },
  });
  assert.deepEqual(calls, ["refund", "capture", "cancel"]);
});

function signed(provider, intent, type = "payment_intent.succeeded") {
  const rawData = JSON.stringify({
    id: "evt_synthetic",
    type,
    data: { object: intent },
  });
  const signature = provider.stripe_.webhooks.generateTestHeaderString({
    payload: rawData,
    secret,
  });
  return {
    data: JSON.parse(rawData),
    rawData,
    headers: { "stripe-signature": signature },
  };
}
test("official Stripe verifies real SDK webhook signatures and ignores sessions not from Medusa", async () => {
  const provider = fixture();
  const payload = signed(provider, {
    id: "pi_synthetic",
    metadata: { session_id: "payses_native" },
    currency: "usd",
    amount_received: 2200,
  });
  const result = await provider.getWebhookActionAndData(payload);
  assert.equal(result.action, "captured");
  assert.equal(result.data.session_id, "payses_native");
  assert.equal(result.data.amount, 22);
  await assert.rejects(
    provider.getWebhookActionAndData({
      ...payload,
      rawData: payload.rawData.replace("2200", "9999"),
    }),
  );
  await assert.rejects(
    provider.getWebhookActionAndData({
      ...payload,
      headers: { "stripe-signature": "invalid" },
    }),
  );
  const unrelated = await provider.getWebhookActionAndData(
    signed(provider, {
      id: "pi_other",
      metadata: {},
      currency: "usd",
      amount_received: 2200,
    }),
  );
  assert.equal(unrelated.action, "not_supported");
});

for (const [event, expected] of [
  ["payment_intent.payment_failed", "failed"],
  ["payment_intent.canceled", "canceled"],
  ["payment_intent.requires_action", "requires_more"],
  ["payment_intent.amount_capturable_updated", "authorized"],
]) {
  test(`official Stripe maps signed ${event}`, async () => {
    const provider = fixture();
    const result = await provider.getWebhookActionAndData(
      signed(
        provider,
        {
          id: "pi_synthetic",
          metadata: { session_id: "payses_native" },
          currency: "usd",
          amount: 2200,
          amount_capturable: 2200,
        },
        event,
      ),
    );
    assert.equal(result.action, expected);
    assert.equal(result.data.session_id, "payses_native");
  });
}
