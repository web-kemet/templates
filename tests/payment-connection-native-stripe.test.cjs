const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const Module = require("node:module");
const { resolve, dirname } = require("node:path");
const { readFileSync } = require("node:fs");
const requireBackend = createRequire(resolve("apps/backend/package.json"));
const ts = requireBackend("typescript");
function load(path, dependencies = {}) {
  const filename = resolve(path),
    mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(dirname(filename));
  const original = mod.require.bind(mod);
  mod.require = (id) =>
    Object.hasOwn(dependencies, id)
      ? dependencies[id]
      : id === "./native-checkout-session"
        ? load("apps/storefront/lib/native-checkout-session.ts", {
            ...dependencies,
            "server-only": {},
          })
        : original(id);
  mod._compile(
    ts.transpileModule(readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2021,
        esModuleInterop: true,
      },
    }).outputText,
    filename,
  );
  return mod.exports;
}
const policy = load("apps/storefront/lib/native-stripe-policy.ts");
const { nativeStripeTestConfiguration } = requireBackend(
  "./.medusa/server/src/lib/native-stripe-configuration.js",
);
const setup = {
  enabled: true,
  mode: "test",
  provider_id: "pp_stripe_stripe",
  publishable_key: "pk_test_synthetic",
};
const session = {
  id: "payses_synthetic",
  provider_id: "pp_stripe_stripe",
  status: "pending",
  amount: 22,
  currency_code: "usd",
  data: { id: "pi_synthetic", client_secret: "pi_synthetic_secret_synthetic" },
};
function fixture(options = {}) {
  const calls = [];
  const cart = {
    id: "cart_synthetic",
    region_id: "reg_synthetic",
    total: 22,
    currency_code: "usd",
    items: [{ quantity: 2 }],
    metadata: { checkout_delivery_revision: "revision" },
    shipping_address: { address_1: "synthetic" },
    shipping_methods: [{ shipping_option_id: "so_synthetic", amount: 2 }],
  };
  const actions = load("apps/storefront/lib/native-stripe-actions.ts", {
    "./native-stripe-policy": policy,
    "./customer": { customerToken: async () => "synthetic-customer-token" },
    "./checkout-validation": { addressInput: () => ({ errors: {} }) },
    "./checkout": {
      checkoutRevision: () => "revision",
      checkoutDisplayedPriceRevision: () => "price",
      checkoutCountries: async () => [{ iso_2: "us" }],
      shippingQuotes: async () => ({
        options: [{ id: "so_synthetic", amount: 2 }],
      }),
    },
    "./commerce": {
      currentCart: async () => cart,
      currentCartId: async () => cart.id,
      store: async (path, body, method, token) => {
        calls.push({ path, body, method, token });
        if (path === "/stripe-checkout/config") return options.setup ?? setup;
        if (path === "/merchant-checkout/session-config")
          return options.sessionSetup ?? setup;
        if (path.startsWith("/payment-providers?"))
          return { payment_providers: [{ id: "pp_stripe_stripe" }] };
        if (path.startsWith("/carts/") && path.endsWith("/complete"))
          return (
            options.completion ?? {
              type: "order",
              order: {
                id: "order_private",
                display_id: 123,
                total: 22,
                currency_code: "usd",
                email: "private@example.invalid",
              },
            }
          );
        if (path.startsWith("/carts/"))
          return {
            cart: {
              payment_collection: options.existing
                ? {
                    id: "pay_col_synthetic",
                    payment_sessions: options.existing,
                  }
                : undefined,
            },
          };
        if (path === "/payment-collections")
          return {
            payment_collection: {
              id: "pay_col_synthetic",
              payment_sessions: [],
            },
          };
        if (path === "/payment-collections/pay_col_synthetic/payment-sessions")
          return {
            payment_collection: {
              id: "pay_col_synthetic",
              payment_sessions: [options.session ?? session],
            },
          };
        throw Error("unexpected request");
      },
    },
  });
  const form = new FormData();
  form.set("revision", "revision");
  form.set("price_revision", "price");
  form.set("amount", "9999");
  form.set("cart_id", "cart_attacker");
  form.set("provider_id", "pp_attacker");
  return { actions, calls, cart, form };
}
async function enabled(work) {
  const before = process.env.STRIPE_NATIVE_TEST_CHECKOUT_ENABLED;
  process.env.STRIPE_NATIVE_TEST_CHECKOUT_ENABLED = "true";
  try {
    await work();
  } finally {
    if (before === undefined)
      delete process.env.STRIPE_NATIVE_TEST_CHECKOUT_ENABLED;
    else process.env.STRIPE_NATIVE_TEST_CHECKOUT_ENABLED = before;
  }
}
test("native Stripe backend configuration cannot activate live credentials and never exposes secrets", () => {
  assert.deepEqual(nativeStripeTestConfiguration({}), { enabled: false });
  const env = {
    STRIPE_NATIVE_TEST_CHECKOUT_ENABLED: "true",
    STRIPE_API_KEY: "sk_test_synthetic",
    STRIPE_WEBHOOK_SECRET: "whsec_synthetic",
    STRIPE_PUBLISHABLE_KEY: "pk_test_synthetic",
  };
  assert.deepEqual(nativeStripeTestConfiguration(env), setup);
  assert.ok(
    !JSON.stringify(nativeStripeTestConfiguration(env)).includes("sk_test"),
  );
  for (const patch of [
    { STRIPE_API_KEY: "sk_live_synthetic" },
    { STRIPE_PUBLISHABLE_KEY: "pk_live_synthetic" },
    { STRIPE_WEBHOOK_SECRET: "" },
    { STRIPE_NATIVE_TEST_CHECKOUT_ENABLED: "yes" },
  ])
    assert.throws(() => nativeStripeTestConfiguration({ ...env, ...patch }));
});
test("native Stripe starts through Medusa with server cart/provider and ignores shopper financial fields", () =>
  enabled(async () => {
    const { actions, calls, form } = fixture();
    const result = await actions.startNativeStripe({}, form);
    assert.equal(result.status, "ready");
    assert.equal(result.clientSecret, session.data.client_secret);
    assert.deepEqual(
      calls.find((call) => call.path === "/payment-collections").body,
      { cart_id: "cart_synthetic" },
    );
    assert.deepEqual(
      calls.find((call) => call.path.endsWith("/payment-sessions")).body,
      { provider_id: "pp_stripe_stripe" },
    );
    assert.ok(!JSON.stringify(calls).includes("cart_attacker"));
    assert.ok(!JSON.stringify(calls).includes("9999"));
  }));
test("native Stripe reuses an existing session and never replaces another gateway invoice", () =>
  enabled(async () => {
    const reused = fixture({ existing: [session] });
    assert.equal(
      (await reused.actions.startNativeStripe({}, reused.form)).status,
      "ready",
    );
    assert.equal(
      reused.calls.filter((call) => call.method === "POST").length,
      0,
    );
    const other = fixture({
      existing: [{ ...session, provider_id: "pp_nowpayments_other" }],
    });
    assert.equal(
      (await other.actions.startNativeStripe({}, other.form)).status,
      "review",
    );
    assert.equal(
      other.calls.filter((call) => call.method === "POST").length,
      0,
    );
  }));
test("stale delivery, wrong total and live-mode setup do not release a checkout secret", () =>
  enabled(async () => {
    const stale = fixture();
    stale.form.set("revision", "old");
    assert.equal(
      (await stale.actions.startNativeStripe({}, stale.form)).status,
      "delivery",
    );
    assert.equal(
      stale.calls.filter((call) => call.method === "POST").length,
      0,
    );
    const mismatch = fixture({ session: { ...session, amount: 21 } });
    assert.deepEqual(
      await mismatch.actions.startNativeStripe({}, mismatch.form),
      { status: "review" },
    );
    const live = fixture({
      setup: { ...setup, publishable_key: "pk_live_synthetic" },
    });
    assert.deepEqual(await live.actions.startNativeStripe({}, live.form), {
      status: "disabled",
    });
  }));
test("native Stripe completion re-fetches browser cart and uses native complete-cart; receipt is allowlisted", () =>
  enabled(async () => {
    const f = fixture({ existing: [session] });
    const result = await f.actions.completeNativeStripe({
      cart_id: "cart_attacker",
      status: "succeeded",
    });
    assert.deepEqual(result, {
      status: "order",
      order: { display_id: 123, total: 22, currency_code: "usd" },
    });
    assert.ok(
      f.calls.some(
        (call) =>
          call.path === "/carts/cart_synthetic/complete" &&
          call.method === "POST",
      ),
    );
    assert.doesNotMatch(JSON.stringify(result), /private|order_private/);
    const pending = fixture({
      existing: [session],
      completion: { type: "cart", error: { message: "secret provider error" } },
    });
    assert.deepEqual(await pending.actions.completeNativeStripe(), {
      status: "pending",
    });
    const other = fixture({
      existing: [{ ...session, provider_id: "pp_other" }],
    });
    assert.equal(
      (await other.actions.completeNativeStripe()).status,
      "unavailable",
    );
    assert.ok(!other.calls.some((call) => call.path.endsWith("/complete")));
  }));

test("merchant Stripe renders an existing intent with its pinned public key, not the newly selected account", async () => {
  const before = process.env.MERCHANT_TEST_CHECKOUT_ENABLED;
  process.env.MERCHANT_TEST_CHECKOUT_ENABLED = "true";
  try {
    const pinned = { ...setup, publishable_key: "pk_test_originalAccount" };
    const f = fixture({
      setup: { ...setup, publishable_key: "pk_test_newAccount" },
      existing: [session],
      sessionSetup: pinned,
    });
    const result = await f.actions.startNativeStripe({}, f.form);
    assert.equal(result.status, "ready");
    assert.equal(result.publishableKey, "pk_test_originalAccount");
    assert.deepEqual(
      f.calls.find((c) => c.path === "/merchant-checkout/session-config").body,
      { cart_id: "cart_synthetic", gateway: "stripe" },
    );
    const missing = fixture({
      existing: [session],
      sessionSetup: { enabled: false },
    });
    assert.equal(
      (await missing.actions.startNativeStripe({}, missing.form)).status,
      "review",
    );
  } finally {
    if (before === undefined) delete process.env.MERCHANT_TEST_CHECKOUT_ENABLED;
    else process.env.MERCHANT_TEST_CHECKOUT_ENABLED = before;
  }
});
