const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const Module = require("node:module");
const { resolve, dirname } = require("node:path");
const { readFileSync } = require("node:fs");
const backend = createRequire(resolve("apps/backend/package.json")),
  ts = backend("typescript");
function load(path, deps = {}) {
  const filename = resolve(path),
    m = new Module(filename, module);
  m.filename = filename;
  m.paths = Module._nodeModulePaths(dirname(filename));
  const original = m.require.bind(m);
  m.require = (id) => (Object.hasOwn(deps, id) ? deps[id] : original(id));
  m._compile(
    ts.transpileModule(readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2021,
        esModuleInterop: true,
      },
    }).outputText,
    filename,
  );
  return m.exports;
}
const policy = load("apps/storefront/lib/native-iyzico-policy.ts");
const { nativeIyzicoTestConfiguration } = backend(
  "./.medusa/server/src/lib/native-iyzico-configuration.js",
);
const env = {
  IYZICO_NATIVE_TEST_CHECKOUT_ENABLED: "true",
  IYZICO_API_KEY: "synthetic_api_key",
  IYZICO_SECRET_KEY: "synthetic_secret_key",
  IYZICO_BINDING_SECRET: "synthetic-independent-binding-key-0000",
  IYZICO_CHECKOUT_BRIDGE_SECRET: "synthetic-independent-bridge-key-0000",
  IYZICO_CALLBACK_URL: "https://store.example.test/api/iyzico-return",
};
test("iyzico native sandbox configuration rejects live and ambiguous callbacks", () => {
  assert.equal(nativeIyzicoTestConfiguration({}).enabled, false);
  assert.equal(nativeIyzicoTestConfiguration(env).options.environment, "test");
  for (const patch of [
    { IYZICO_ENVIRONMENT: "live" },
    { IYZICO_BINDING_SECRET: env.IYZICO_CHECKOUT_BRIDGE_SECRET },
    { IYZICO_CALLBACK_URL: "http://store.example.test/api/iyzico-return" },
    {
      IYZICO_CALLBACK_URL:
        "https://store.example.test/api/iyzico-return?next=other",
    },
    { IYZICO_CALLBACK_URL: "https://store.example.test/en/iyzico-return" },
  ])
    assert.throws(() => nativeIyzicoTestConfiguration({ ...env, ...patch }));
});
test("iyzico shopper destination accepts only sandbox provider HTTPS origins", () => {
  assert.equal(
    policy.nativeIyzicoHostedUrl(
      "https://sandbox-cpp.iyzipay.com/?token=synthetic",
    ),
    "https://sandbox-cpp.iyzipay.com/?token=synthetic",
  );
  for (const value of [
    undefined,
    "https://cpp.iyzipay.com/",
    "https://sandbox-cpp.iyzipay.com.attacker.invalid/",
    "http://sandbox-cpp.iyzipay.com/",
    "https://user:secret@sandbox-cpp.iyzipay.com/",
    "https://sandbox-cpp.iyzipay.com/#paid",
  ])
    assert.throws(() => policy.nativeIyzicoHostedUrl(value));
  assert.equal(
    policy.parseNativeIyzicoSetup({
      enabled: true,
      mode: "live",
      provider_id: policy.nativeIyzicoProviderId,
    }),
    false,
  );
});
function actionsFixture() {
  let cart = {
      id: "cart_synthetic",
      metadata: { checkout_delivery_revision: "r" },
      shipping_methods: [{ shipping_option_id: "so_synthetic", amount: 0 }],
      shipping_address: {},
      email: "synthetic@example.test",
    },
    owner = "a".repeat(64),
    ip = "192.0.2.1";
  const calls = [];
  const mod = load("apps/storefront/lib/native-iyzico-actions.ts", {
    "next/headers": { headers: async () => ({ get: () => ip }) },
    "next/navigation": {
      redirect: (destination) => {
        throw Object.assign(Error("redirect"), { destination });
      },
    },
    "./commerce": {
      currentCart: async () => cart,
      currentCartId: async () => cart?.id,
      store: async (path, body, ...rest) => {
        calls.push({ path, body, rest });
        if (path.endsWith("config"))
          return {
            enabled: true,
            mode: "test",
            provider_id: policy.nativeIyzicoProviderId,
          };
        if (path.endsWith("handoff"))
          return {
            status: "ready",
            checkout_url: "https://sandbox-cpp.iyzipay.com/?token=synthetic",
          };
        return {
          status: "order",
          order: { display_id: 12, total: 22, currency_code: "try" },
        };
      },
    },
    "./customer": { customerToken: async () => "native-customer-token" },
    "./checkout-owner": { currentCheckoutOwner: async () => owner },
    "./checkout": {
      checkoutRevision: () => "r",
      checkoutDisplayedPriceRevision: () => "p",
      checkoutCountries: async () => [{ iso_2: "tr" }],
      shippingQuotes: async () => ({
        options: [{ id: "so_synthetic", amount: 0 }],
      }),
    },
    "./checkout-validation": { addressInput: () => ({ errors: {} }) },
    "./native-iyzico-policy": policy,
    "./native-stripe-policy": load(
      "apps/storefront/lib/native-stripe-policy.ts",
    ),
  });
  const form = new FormData();
  for (const [key, value] of Object.entries({
    revision: "r",
    price_revision: "p",
    identity_number: "11111111111",
    billing_same_as_shipping: "on",
    cart_id: "cart_attacker",
    trusted_ip: "203.0.113.8",
    checkout_url: "https://attacker.invalid",
  }))
    form.set(key, value);
  return {
    mod,
    calls,
    form,
    setOwner: (value) => (owner = value),
    setIp: (value) => (ip = value),
  };
}
async function withEnv(fn) {
  const fields = {
      IYZICO_NATIVE_TEST_CHECKOUT_ENABLED: "true",
      IYZICO_CHECKOUT_BRIDGE_SECRET: "synthetic-bridge-for-storefront-000000",
      IYZICO_TRUSTED_IP_HEADER: "x-real-ip",
    },
    old = Object.fromEntries(
      Object.keys(fields).map((key) => [key, process.env[key]]),
    );
  Object.assign(process.env, fields);
  try {
    await fn();
  } finally {
    for (const [key, value] of Object.entries(old))
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
  }
}
test("iyzico server action derives cart/owner/IP and never forwards form destinations", () =>
  withEnv(async () => {
    const f = actionsFixture();
    await assert.rejects(
      f.mod.startNativeIyzico({}, f.form),
      (error) =>
        error.destination ===
        "https://sandbox-cpp.iyzipay.com/?token=synthetic",
    );
    const call = f.calls.find((call) => call.path.endsWith("handoff"));
    assert.equal(call.body.cart_id, "cart_synthetic");
    assert.equal(call.body.trusted_ip, "192.0.2.1");
    assert.equal(call.body.checkout_url, undefined);
    assert.equal(call.rest[3], "a".repeat(64));
    assert.equal(
      (await f.mod.completeNativeIyzicoOrder()).order.display_id,
      12,
    );
  }));
test("iyzico action rejects missing ownership, ambiguous IP and stale revisions before handoff", () =>
  withEnv(async () => {
    for (const mutate of [
      (f) => f.setOwner(null),
      (f) => f.setIp("192.0.2.1, 203.0.113.1"),
      (f) => f.form.set("revision", "stale"),
      (f) => f.form.delete("billing_same_as_shipping"),
    ]) {
      const f = actionsFixture();
      mutate(f);
      const result = await f.mod.startNativeIyzico({}, f.form);
      assert.ok(result.status);
      assert.equal(
        f.calls.filter((call) => call.path.endsWith("handoff")).length,
        0,
      );
    }
  }));
test("iyzico callback redirects to a fixed return without trusting token/status/Host", () =>
  withEnv(async () => {
    const callback = load("apps/storefront/app/api/iyzico-return/route.ts", {
      "../../../lib/native-iyzico-policy": policy,
    });
    const result = await callback.POST(
      new Request(
        "https://attacker.invalid/api/iyzico-return?next=https://attacker.invalid",
        {
          method: "POST",
          body: "token=private&paymentStatus=SUCCESS&next=https://attacker.invalid",
        },
      ),
    );
    assert.equal(result.status, 303);
    assert.equal(result.headers.get("location"), "/en/iyzico-return");
    assert.equal(result.headers.get("referrer-policy"), "no-referrer");
    const large = await callback.POST(
      new Request("https://store.example.test/api/iyzico-return", {
        method: "POST",
        body: "x".repeat(4097),
      }),
    );
    assert.equal(large.status, 413);
  }));
