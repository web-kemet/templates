const test = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const base = "../apps/backend/.medusa/server/src/lib/";
const { checkoutBridgeSecret } = require(
  base + "checkout-bridge-configuration.js",
);
const { merchantCheckoutInstallation } = require(
  base + "payment-connection/merchant-checkout.js",
);
const { checkoutBridgeAuthenticated } = require(base + "checkout-bridge.js");
function configuration() {
  return {
    NODE_ENV: "production",
    MERCHANT_TEST_CHECKOUT_ENABLED: "true",
    PAYMENT_INSTALLATION_ID: "bridge-test",
    PAYMENT_CREDENTIAL_ACTIVE_KEY_ID: "key1",
    PAYMENT_CREDENTIAL_KEYS: JSON.stringify({
      key1: randomBytes(32).toString("base64"),
    }),
    PAYMENT_STOREFRONT_ORIGIN: "https://store.example.test",
    PAYMENT_CHECKOUT_BRIDGE_SECRET: randomBytes(32).toString("hex"),
  };
}
test("checkout installation refuses weak/reused capabilities and noncanonical trusted origins without exposing secrets", () => {
  const env = configuration();
  assert.equal(
    merchantCheckoutInstallation(env).bridgeSecret,
    env.PAYMENT_CHECKOUT_BRIDGE_SECRET,
  );
  for (const value of [
    "",
    " ".repeat(64),
    "é".repeat(64),
    "a".repeat(64),
    "x".repeat(257),
    "placeholder-change-me-".repeat(4),
    randomBytes(16).toString("hex"),
  ])
    assert.throws(() =>
      merchantCheckoutInstallation({
        ...env,
        PAYMENT_CHECKOUT_BRIDGE_SECRET: value,
      }),
    );
  for (const name of [
    "JWT_SECRET",
    "COOKIE_SECRET",
    "AUTH_RATE_LIMIT_SECRET",
    "MERCHANT_AUTH_BRIDGE_SECRET",
    "CUSTOMER_AUTH_BRIDGE_SECRET",
  ])
    assert.throws(() =>
      merchantCheckoutInstallation({
        ...env,
        [name]: env.PAYMENT_CHECKOUT_BRIDGE_SECRET,
      }),
    );
  const vaultKey = JSON.parse(env.PAYMENT_CREDENTIAL_KEYS).key1;
  for (const value of [
    vaultKey,
    Buffer.from(vaultKey, "base64").toString("hex"),
    Buffer.from(vaultKey, "base64").toString("base64url"),
  ])
    assert.throws(() =>
      merchantCheckoutInstallation({
        ...env,
        PAYMENT_CHECKOUT_BRIDGE_SECRET: value,
      }),
    );
  for (const origin of [
    "https://store.example.test/",
    "https://STORE.example.test",
    "https://store.example.test:443",
    "https://store.example.test?x=1",
    "https://user:pass@store.example.test",
    "https://store.example.test/path",
    "http://store.example.test",
  ])
    assert.throws(() =>
      merchantCheckoutInstallation({
        ...env,
        PAYMENT_STOREFRONT_ORIGIN: origin,
      }),
    );
  try {
    merchantCheckoutInstallation({
      ...env,
      JWT_SECRET: env.PAYMENT_CHECKOUT_BRIDGE_SECRET,
    });
    assert.fail("must refuse");
  } catch (error) {
    assert.ok(!error.message.includes(env.PAYMENT_CHECKOUT_BRIDGE_SECRET));
  }
});
test("bridge authentication fails closed even when called outside normal application startup", () => {
  const env = configuration();
  const names = [...Object.keys(env), "JWT_SECRET"];
  const old = Object.fromEntries(names.map((k) => [k, process.env[k]]));
  try {
    Object.assign(process.env, env);
    delete process.env.JWT_SECRET;
    assert.equal(
      checkoutBridgeAuthenticated(env.PAYMENT_CHECKOUT_BRIDGE_SECRET),
      true,
    );
    for (const value of [
      undefined,
      [env.PAYMENT_CHECKOUT_BRIDGE_SECRET],
      env.PAYMENT_CHECKOUT_BRIDGE_SECRET + "x",
      "é".repeat(64),
    ])
      assert.equal(checkoutBridgeAuthenticated(value), false);
    process.env.JWT_SECRET = env.PAYMENT_CHECKOUT_BRIDGE_SECRET;
    assert.equal(
      checkoutBridgeAuthenticated(env.PAYMENT_CHECKOUT_BRIDGE_SECRET),
      false,
    );
    delete process.env.JWT_SECRET;
    process.env.PAYMENT_CHECKOUT_BRIDGE_SECRET = " ".repeat(64);
    assert.equal(checkoutBridgeAuthenticated(" ".repeat(64)), false);
    assert.throws(() =>
      checkoutBridgeSecret("PAYMENT_CHECKOUT_BRIDGE_SECRET", {}),
    );
  } finally {
    for (const [k, v] of Object.entries(old)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});
