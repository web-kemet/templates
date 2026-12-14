// Deferred pure/mock closure fixtures. Build backend first; no live services or credentials.
const test = require("node:test");
const assert = require("node:assert/strict");
const base = "../apps/backend/.medusa/server/src/lib/";
const { recordedBarrierReleaseAllowed } = require(
  base + "checkout-recovery-policy.js",
);
const {
  assertInternalCartAdmission,
  assertDemoMaintenanceOnly,
  withInternalCartWrite,
} = require(base + "checkout-internal-write.js");
const { paymentModuleConfiguration, nowpaymentsProviderDescriptor } = require(
  base + "payment-module-configuration.js",
);
const {
  POST,
} = require("../apps/backend/.medusa/server/src/api/admin/checkout-maintenance/route.js");
test("only an old uncertain barrier after verified recorded success can qualify", () => {
  const now = Date.now();
  const valid = {
    checkoutCount: 1,
    completionCount: 1,
    barrierCount: 1,
    linkCount: 1,
    deleted: false,
    completionState: "finished",
    barrierState: "uncertain",
    orderVerified: true,
    completionUpdated: new Date(now - 700000),
    barrierUpdated: new Date(now - 700000),
  };
  assert.equal(recordedBarrierReleaseAllowed(valid, now), true);
  for (const patch of [
    { completionState: "completing" },
    { completionState: "needs_review" },
    { barrierState: "active" },
    { orderVerified: false },
    { deleted: true },
    { barrierCount: 2 },
    { linkCount: 0 },
    { completionUpdated: new Date(now) },
    { barrierUpdated: "invalid" },
  ])
    assert.equal(
      recordedBarrierReleaseAllowed({ ...valid, ...patch }, now),
      false,
    );
});
test("internal writes require admission; demo maintenance is forbidden during processing", () => {
  assert.throws(() => assertInternalCartAdmission("cart_test"));
  assert.doesNotThrow(() =>
    assertDemoMaintenanceOnly({ NODE_ENV: "development" }),
  );
  for (const env of [
    { NODE_ENV: "production" },
    { NOWPAYMENTS_RECONCILIATION_ENABLED: "true" },
    { NOWPAYMENTS_CHECKOUT_COORDINATION_ENABLED: "true" },
  ])
    assert.throws(() => assertDemoMaintenanceOnly(env));
});
test("internal admitted write holds the same lane and revokes its context", async () => {
  const prior = process.env.REDIS_URL;
  process.env.REDIS_URL = "redis://unit-test-not-used:6379";
  const rows = [];
  const service = {
    listGatewayCheckouts: async () => [],
    createGatewayWriteBarriers: async (r) => rows.push({ ...r }),
    updateGatewayWriteBarriers: async (p) =>
      Object.assign(
        rows.find((r) => r.id === p.id),
        p,
      ),
  };
  const scope = {
    resolve: (key) =>
      key === "paymentLedger"
        ? service
        : { execute: async (_key, fn) => fn(new AbortController().signal) },
  };
  try {
    await withInternalCartWrite(scope, "cart_test", async () => {
      assert.doesNotThrow(() => assertInternalCartAdmission("cart_test"));
      assert.throws(() => assertInternalCartAdmission("cart_other"));
      await assert.rejects(
        withInternalCartWrite(scope, "cart_test", async () => {}),
      );
    });
    assert.equal(rows[0].state, "finished");
    assert.throws(() => assertInternalCartAdmission("cart_test"));
  } finally {
    if (prior === undefined) delete process.env.REDIS_URL;
    else process.env.REDIS_URL = prior;
  }
});
test("default module configuration never registers NOW and preserves conditional Stripe", () => {
  assert.deepEqual(paymentModuleConfiguration({}), []);
  const stripe = paymentModuleConfiguration({
    STRIPE_API_KEY: "unit-not-live",
    STRIPE_WEBHOOK_SECRET: "unit-not-live",
  });
  assert.equal(stripe[0].options.providers.length, 1);
  assert.equal(stripe[0].options.providers[0].id, "stripe");
  assert.deepEqual(
    paymentModuleConfiguration({
      NOWPAYMENTS_CHECKOUT_COORDINATION_ENABLED: "true",
    }),
    [],
  );
  assert.throws(() =>
    paymentModuleConfiguration({ STRIPE_API_KEY: "unit-not-live" }),
  );
});
test("future descriptor uses configured suffix and canonical server options without activation", () => {
  const env = {
    NOWPAYMENTS_API_KEY: "unit-test-api-key-not-live-0000000",
    NOWPAYMENTS_IPN_SECRET: "unit-test-ipn-secret-not-live-0000000",
    NOWPAYMENTS_BINDING_SECRET: "unit-test-binding-not-live-000000000",
    NOWPAYMENTS_CHECKOUT_BRIDGE_SECRET: "unit-test-bridge-not-live-0000000000",
    NOWPAYMENTS_ACCOUNT_HASH: "a".repeat(64),
    NOWPAYMENTS_IPN_URL:
      "https://api.example.invalid/integrations/nowpayments/ipn",
    NOWPAYMENTS_SUCCESS_URL: "https://store.example.invalid/en/payment-return",
    NOWPAYMENTS_CANCEL_URL: "https://store.example.invalid/en/payment-return",
    NOWPAYMENTS_PAY_CURRENCY: "btc",
    NOWPAYMENTS_FIAT_CURRENCIES: "usd",
    NOWPAYMENTS_PROVIDER_ID: "pp_nowpayments_merchant",
    NOWPAYMENTS_APPROVED_SHIPPING_COUNTRIES: "us",
    REDIS_URL: "redis://unit-test-not-used:6379",
  };
  const descriptor = nowpaymentsProviderDescriptor(env);
  assert.equal(descriptor.id, "merchant");
  assert.equal(descriptor.resolve, "./src/modules/nowpayments");
  assert.equal(descriptor.options.accountHash, env.NOWPAYMENTS_ACCOUNT_HASH);
});
test("maintenance endpoint does not resolve dependencies under closed gates", async () => {
  const res = {
    setHeader() {},
    status(code) {
      this.code = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  await POST(
    {
      scope: {
        resolve() {
          throw Error("must not query");
        },
      },
    },
    res,
  );
  assert.equal(res.code, 503);
  assert.equal(res.body.code, "maintenance_disabled");
});
