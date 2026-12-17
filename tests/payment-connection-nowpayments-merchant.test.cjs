const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  merchantNowpaymentsInstalled,
  nowpaymentsMerchantInstallation,
} = require("../apps/backend/.medusa/server/src/lib/payment-connection/nowpayments-activation.js");
const {
  POST,
} = require("../apps/backend/.medusa/server/src/api/admin/nowpayments-activation/route.js");
const {
  POST: recover,
} = require("../apps/backend/.medusa/server/src/api/admin/nowpayments-activation/recover/route.js");
const { randomBytes } = require("node:crypto");
const env = {
  NOWPAYMENTS_MERCHANT_CHECKOUT_ENABLED: "true",
  MERCHANT_TEST_CHECKOUT_ENABLED: "true",
  PAYMENT_CHECKOUT_STAGE: "isolated-staging",
  REDIS_URL: "redis://synthetic.example:6379",
  NOWPAYMENTS_CHECKOUT_STOCK_LOCATION_ID: "sloc_synthetic",
  PAYMENT_INSTALLATION_ID: "synthetic",
  PAYMENT_CREDENTIAL_ACTIVE_KEY_ID: "synthetic",
  PAYMENT_CREDENTIAL_KEYS: JSON.stringify({
    synthetic: randomBytes(32).toString("base64"),
  }),
  PAYMENT_STOREFRONT_ORIGIN: "https://store.example.test",
  PAYMENT_BACKEND_ORIGIN: "https://api.example.test",
  PAYMENT_CHECKOUT_BRIDGE_SECRET: "synthetic-independent-shared-bridge-000000",
  PAYMENT_CRYPTO_ASSET: "btc",
  PAYMENT_CRYPTO_FIAT_CURRENCIES: "usd",
  NOWPAYMENTS_APPROVED_SHIPPING_COUNTRIES: "us",
};
test("NOWPayments merchant stage validates installation without any deployment account API key", () => {
  assert.equal(merchantNowpaymentsInstalled({}), false);
  assert.equal(merchantNowpaymentsInstalled(env), true);
  const config = nowpaymentsMerchantInstallation(env);
  assert.equal(config.asset, "btc");
  assert.equal(
    config.ipnCallbackUrl,
    "https://api.example.test/integrations/nowpayments/ipn",
  );
  assert.equal("apiKey" in config, false);
  for (const patch of [
    { PAYMENT_CHECKOUT_STAGE: "production" },
    { NOWPAYMENTS_APPROVED_SHIPPING_COUNTRIES: "tr" },
    { PAYMENT_CRYPTO_ASSET: "../btc" },
    { PAYMENT_CRYPTO_FIAT_CURRENCIES: "btc" },
    { PAYMENT_BACKEND_ORIGIN: "http://localhost" },
    { MERCHANT_TEST_CHECKOUT_ENABLED: "false" },
    { REDIS_URL: "" },
    { NOWPAYMENTS_CHECKOUT_STOCK_LOCATION_ID: "" },
  ])
    assert.throws(() => nowpaymentsMerchantInstallation({ ...env, ...patch }));
});
test("activation and recovery reject unauthenticated requests without inspecting DB or provider", async () => {
  for (const route of [POST, recover]) {
    let code, result;
    await route(
      {
        headers: {},
        body: { operation: "enable", revision: 1 },
        scope: {
          resolve() {
            throw Error("must not access data");
          },
        },
      },
      {
        setHeader() {},
        status(v) {
          code = v;
          return this;
        },
        json(v) {
          result = v;
          return this;
        },
      },
    );
    assert.equal(code, 409);
    assert.ok(result.code);
  }
});
