const test = require("node:test");
const assert = require("node:assert/strict");
const Provider =
  require("../apps/backend/.medusa/server/src/modules/moyasar/service.js").default;
const {
  nativeMoyasarTestConfiguration,
} = require("../apps/backend/.medusa/server/src/lib/native-moyasar-configuration.js");
function fixture() {
  const options = {
    secretKey: "sk_test_synthetic",
    publishableKey: "pk_test_synthetic",
    bindingSecret: "synthetic-independent-binding-secret-000000",
    webhookSecret: "synthetic-webhook-token-000000",
    callbackUrl: "https://store.example.test/en/moyasar-return",
    capture: false,
    methods: ["creditcard", "stcpay"],
  };
  const provider = new Provider({}, options);
  let reads = 0,
    refundCalls = 0,
    captureCalls = 0,
    remote;
  provider.client_.createPaymentIntent = async (body) => {
    assert.equal(body.amount, 2200);
    assert.equal(body.currency, "SAR");
    assert.equal(body.callback_url, options.callbackUrl);
    return {
      id: "intent_synthetic",
      amount: 2200,
      currency: "SAR",
      client_secret: "synthetic_intent_secret",
      status: "created",
      expires_at: new Date(Date.now() + 3600000).toISOString(),
      created_at: new Date().toISOString(),
    };
  };
  provider.client_.retrievePayment = async (id) => {
    reads++;
    return { ...remote, id };
  };
  provider.client_.capturePayment = async () => {
    captureCalls++;
    remote = { ...remote, status: "captured", captured: 2200 };
    return remote;
  };
  provider.client_.refundPayment = async (_id, amount) => {
    refundCalls++;
    remote = { ...remote, status: "refunded", refunded: amount };
    return remote;
  };
  return {
    provider,
    options,
    get reads() {
      return reads;
    },
    get refundCalls() {
      return refundCalls;
    },
    get captureCalls() {
      return captureCalls;
    },
    set remote(value) {
      remote = value;
    },
    async start() {
      const result = await provider.initiatePayment({
        amount: 22,
        currency_code: "sar",
        data: {
          session_id: "payses_synthetic",
          callback_url: "https://attacker.invalid",
        },
      });
      remote = {
        id: result.data.payment_id,
        status: "authorized",
        amount: 2200,
        currency: "SAR",
        refunded: 0,
        captured: 0,
        metadata: { medusa_session_id: "payses_synthetic" },
        source: { name: "private buyer", number: "private card data" },
      };
      return result.data;
    },
  };
}
test("native Moyasar configuration is explicit test-only with a fixed return URL", () => {
  assert.deepEqual(nativeMoyasarTestConfiguration({}), { enabled: false });
  const env = {
    MOYASAR_NATIVE_TEST_CHECKOUT_ENABLED: "true",
    MOYASAR_SECRET_KEY: "sk_test_synthetic",
    MOYASAR_PUBLISHABLE_KEY: "pk_test_synthetic",
    MOYASAR_BINDING_SECRET: "synthetic-independent-binding-secret-000000",
    MOYASAR_WEBHOOK_SECRET: "synthetic-webhook-token-000000",
    MOYASAR_CALLBACK_URL: "https://store.example.test/en/moyasar-return",
  };
  assert.equal(
    nativeMoyasarTestConfiguration(env).provider_id,
    "pp_moyasar_moyasar",
  );
  for (const patch of [
    { MOYASAR_SECRET_KEY: "sk_live_synthetic" },
    { MOYASAR_CALLBACK_URL: "http://store.example.test/en/moyasar-return" },
    {
      MOYASAR_CALLBACK_URL:
        "https://store.example.test/en/moyasar-return?cart=other",
    },
    { MOYASAR_WEBHOOK_SECRET: env.MOYASAR_BINDING_SECRET },
  ])
    assert.throws(() => nativeMoyasarTestConfiguration({ ...env, ...patch }));
});
test("official-derived Moyasar binds native fields and never returns raw provider/card objects", async () => {
  const f = fixture(),
    data = await f.start();
  assert.equal(data.callback_url, f.options.callbackUrl);
  assert.equal(data.manual, true);
  assert.deepEqual(data.methods, ["creditcard", "stcpay"]);
  const result = await f.provider.authorizePayment({ data });
  assert.equal(result.status, "authorized");
  assert.doesNotMatch(
    JSON.stringify(result),
    /private buyer|private card data|"payment":/,
  );
  for (const patch of [
    { amount: 1 },
    { currency: "USD" },
    { payment_id: "other" },
    { callback_url: "https://attacker.invalid" },
    { manual: false },
    { metadata: { medusa_session_id: "payses_other" } },
  ])
    await assert.rejects(
      f.provider.authorizePayment({ data: { ...data, ...patch } }),
      /binding mismatch/,
    );
});
test("Moyasar capture/refund checks provider binding and one-refund restriction", async () => {
  const f = fixture(),
    data = await f.start();
  await f.provider.capturePayment({ data });
  assert.equal(f.captureCalls, 1);
  await f.provider.capturePayment({ data });
  assert.equal(f.captureCalls, 1);
  await f.provider.refundPayment({ data, amount: 5.5 });
  assert.equal(f.refundCalls, 1);
  await assert.rejects(
    f.provider.refundPayment({ data, amount: 1 }),
    /one refund/,
  );
  assert.equal(f.refundCalls, 1);
  const mismatch = fixture(),
    wrong = await mismatch.start();
  mismatch.remote = {
    status: "paid",
    amount: 2100,
    currency: "SAR",
    refunded: 0,
  };
  assert.equal(
    (await mismatch.provider.authorizePayment({ data: wrong })).status,
    "error",
  );
  await assert.rejects(
    mismatch.provider.refundPayment({ data: wrong, amount: 1 }),
    /binding mismatch/,
  );
});
test("Moyasar deletion/amount change refuse a payable or uncertain session", async () => {
  const f = fixture(),
    data = await f.start();
  await assert.rejects(
    f.provider.deletePayment({ data }),
    /may still be payable/,
  );
  await assert.rejects(
    f.provider.updatePayment({ data, amount: 23, currency_code: "sar" }),
    /reconciliation/,
  );
  f.provider.client_.retrievePayment = async () => {
    throw Error("synthetic lookup failure");
  };
  await assert.rejects(f.provider.deletePayment({ data }));
});
test("Moyasar webhooks require secret/mode, retrieve provider state and ignore stale event amounts", async () => {
  const f = fixture(),
    data = await f.start();
  const event = {
    type: "payment_authorized",
    secret_token: f.options.webhookSecret,
    live: false,
    data: {
      id: data.payment_id,
      amount: 1,
      currency: "USD",
      metadata: { medusa_session_id: "payses_spoof" },
    },
  };
  const result = await f.provider.getWebhookActionAndData({ data: event });
  assert.equal(result.action, "authorized");
  assert.equal(result.data.session_id, "payses_synthetic");
  assert.equal(result.data.amount, 22);
  assert.equal(f.reads, 1);
  for (const patch of [
    { secret_token: "wrong" },
    { live: true },
    { type: "unsupported" },
  ])
    assert.equal(
      (
        await f.provider.getWebhookActionAndData({
          data: { ...event, ...patch },
        })
      ).action,
      "not_supported",
    );
  assert.equal(f.reads, 1);
});
