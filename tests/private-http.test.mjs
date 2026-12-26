import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(
  new URL("../apps/backend/package.json", import.meta.url),
);
const ts = require("typescript");
function load(path, deps = {}) {
  const module = { exports: {} };
  const source = ts.transpileModule(
    readFileSync(
      new URL("../apps/backend/src/" + path, import.meta.url),
      "utf8",
    ),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  new Function("require", "module", "exports", source)(
    (id) => {
      if (id in deps) return deps[id];
      throw Error("Unexpected dependency " + id);
    },
    module,
    module.exports,
  );
  return module.exports;
}
const { privateHttp, closedRawOrder, closedMerchantAdministration } = load(
  "lib/private-http.ts",
);
test("private backend route headers do not depend on provider/security activation", () => {
  const headers = {},
    steps = [];
  privateHttp(
    {},
    {
      setHeader(k, v) {
        headers[k] = v;
        steps.push(k);
      },
    },
    () => {
      assert.equal(headers["Cache-Control"], "private, no-store");
      steps.push("next");
    },
  );
  assert.deepEqual(headers, {
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex, nofollow",
  });
  assert.equal(steps.at(-1), "next");
});
test("actual custom middleware registers privacy before custom authentication, including guest carts and recovery", () => {
  const noop = () => {};
  const routes = load("api/middlewares.ts", {
    "../lib/private-http": {
      privateHttp,
      closedRawOrder,
      closedMerchantAdministration,
    },
    "../lib/customer-profile-http": { customerProfileHttp: noop },
    "../lib/auth-abuse": {
      authAbuseMiddleware: noop,
      registrationAbuseMiddleware: noop,
    },
    "../lib/customer-email/session-fence": { customerSessionFence: noop },
    "../lib/merchant-email/session-fence": { merchantSessionFence: noop },
    "../lib/merchant-email/native-guard": { merchantNativeResetGuard: noop },
    "../lib/checkout-admin-write": { checkoutAdminWriteMiddleware: noop },
    "../lib/checkout-write-middleware": { checkoutWriteMiddleware: noop },
    "@medusajs/framework/http": {
      defineMiddlewares: (v) => v,
      authenticate: () => noop,
    },
    "@medusajs/framework/utils": {},
    "../lib/delivery-coverage": {},
  }).default.routes;
  for (const matcher of [
    "/admin/*",
    "/auth/*",
    "/store/customers",
    "/store/customers/*",
    "/store/customer-security",
    "/store/customer-password",
    "/store/customer-registration",
    "/store/customer-orders/*",
    "/store/carts",
    "/store/carts/*",
    "/store/payment-collections/*",
    "/integrations/customer-auth",
    "/integrations/merchant-auth/*",
  ]) {
    const first = routes.find((route) => route.matcher === matcher);
    assert.equal(first.middlewares[0], privateHttp, matcher);
    assert.equal(first.method, undefined);
  }
  assert.equal(
    routes
      .filter((route) => route.middlewares?.[0] === privateHttp)
      .some((route) =>
        ["/store/products", "/store/*", "/static/*"].includes(route.matcher),
      ),
    false,
    "public catalog/media caching remains independent",
  );
});

test("both shipped edge recipes cover early native API refusals without changing unrelated hosts or public static paths", () => {
  const caddy = readFileSync(
    new URL("../deploy/Caddyfile", import.meta.url),
    "utf8",
  );
  const backend = caddy.slice(caddy.indexOf("{$BACKEND_HOST}"));
  assert.match(backend, /@private_api not path \/static\/\* \/health/);
  assert.match(backend, /header @private_api\s*\{/);
  assert.match(backend, /Cache-Control "private, no-store"/);
  assert.match(backend, /\bdefer\b/);
  const nginx = readFileSync(
    new URL("../deploy/cloudpanel/backend.location.conf", import.meta.url),
    "utf8",
  );
  assert.ok(
    nginx.includes("location ~ ^/(admin|auth|store|integrations)(/|$)"),
  );
  for (const header of [
    "Cache-Control",
    "Referrer-Policy",
    "X-Content-Type-Options",
    "X-Robots-Tag",
  ])
    assert.match(
      nginx,
      new RegExp("add_header " + header + ' "[^"\\n]+" always;'),
    );
  assert.equal(
    (nginx.match(/proxy_pass http:\/\/127\.0\.0\.1:19000;/g) || []).length,
    2,
  );
  // Source-policy regression only: target nginx -t / caddy validate remain unrun.
});

test("raw native order retrieval and transfers reveal no order/recipient metadata for any supplied actor or known ID", () => {
  for (const actor_type of [undefined, "customer", "user"]) {
    const headers = {};
    let status, body;
    closedRawOrder(
      { params: { id: "order_known" }, auth_context: { actor_type } },
      {
        setHeader(k, v) {
          headers[k] = v;
        },
        status(code) {
          status = code;
          return this;
        },
        json(data) {
          body = data;
        },
      },
    );
    assert.equal(status, 404);
    assert.deepEqual(body, { code: "order_unavailable" });
    assert.equal(headers["Cache-Control"], "private, no-store");
  }
});

test("native-compatible customer order list enforces actor ownership and a fixed public projection even with expanded caller fields", async () => {
  const calls = [];
  const { GET } = load("api/store/orders/route.ts", {
    "../../../lib/private-http": { privateHttp },
    "@medusajs/medusa/core-flows": {
      getOrdersListWorkflow: () => ({
        run: async (input) => {
          calls.push(input);
          return {
            result: {
              rows: [
                {
                  id: "order_owned",
                  total: 7,
                  currency_code: "usd",
                  metadata: { secret: "PRIVATE" },
                  customer_id: "cus_owned",
                  payment_collections: [{ secret: "PRIVATE" }],
                },
              ],
              metadata: { count: 1, skip: 0, take: 50 },
            },
          };
        },
      }),
    },
  });
  const response = () => ({
    headers: {},
    statusCode: 200,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  });
  for (const actor_type of [undefined, "user"]) {
    const res = response();
    await GET({ auth_context: { actor_type } }, res);
    assert.equal(res.statusCode, 401);
  }
  assert.equal(calls.length, 0);
  const res = response();
  await GET(
    {
      scope: {},
      auth_context: { actor_type: "customer", actor_id: "cus_owned" },
      filterableFields: { customer_id: "cus_foreign", is_draft_order: true },
      queryConfig: {
        fields: ["*", "metadata", "payment_collections"],
        pagination: { take: 10000, skip: 0 },
      },
    },
    res,
  );
  assert.equal(calls[0].input.variables.filters.customer_id, "cus_owned");
  assert.equal(calls[0].input.variables.filters.is_draft_order, false);
  assert.equal(calls[0].input.variables.take, 50);
  assert.equal(calls[0].input.fields.includes("metadata"), false);
  assert.deepEqual(res.body.orders, [
    { id: "order_owned", total: 7, currency_code: "usd" },
  ]);
  assert.equal(res.headers["Cache-Control"], "private, no-store");
});

const { publicCustomerResponse, customerProfileHttp } = load(
  "lib/customer-profile-http.ts",
  { "./private-http": { privateHttp } },
);
test("native customer responses omit private metadata and arbitrary expanded relations at every supported shape", () => {
  const address = {
    id: "ca_1",
    city: "Istanbul",
    metadata: { private: true },
    customer_id: "cus_1",
  };
  const customer = {
    id: "cus_1",
    email: "a@example.test",
    metadata: { note: "private" },
    orders: [{ metadata: { private: true } }],
    addresses: [address],
  };
  for (const key of ["customer", "parent"]) {
    const result = publicCustomerResponse({ [key]: customer, secret: true });
    assert.deepEqual(result, {
      [key]: {
        id: "cus_1",
        email: "a@example.test",
        addresses: [{ id: "ca_1", city: "Istanbul" }],
      },
    });
  }
  assert.deepEqual(
    publicCustomerResponse({
      addresses: [address],
      count: 1,
      offset: 0,
      limit: 50,
    }),
    {
      addresses: [{ id: "ca_1", city: "Istanbul" }],
      count: 1,
      offset: 0,
      limit: 50,
    },
  );
  assert.deepEqual(publicCustomerResponse({ address }), {
    address: { id: "ca_1", city: "Istanbul" },
  });
  assert.deepEqual(
    publicCustomerResponse({ code: "invalid_customer_fields" }),
    { code: "invalid_customer_fields" },
  );
});
test("customer HTTP contract rejects native registration and private writes but keeps supported native profile/address operations", () => {
  const response = () => ({
    headers: {},
    statusCode: 200,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  });
  for (const [path, body, status] of [
    ["/store/customers", { email: "other@example.test" }, 404],
    ["/STORE/CUSTOMERS/", { email: "other@example.test" }, 404],
    ["/store/%63ustomers/", { email: "other@example.test" }, 404],
    ["/store/customers/%", { first_name: "Ada" }, 400],
    ["/store/customers/me", { metadata: { note: "overwrite" } }, 400],
    ["/store/customers/me", { email: "other@example.test" }, 400],
    ["/store/customers/me/addresses", { customer_id: "cus_other" }, 400],
    ["/store/customers/me/addresses/ca_1", { metadata: {} }, 400],
    ["/store/customers/me", { first_name: "Ada", phone: null }, 200],
    [
      "/store/customers/me/addresses",
      { city: "Istanbul", is_default_billing: true },
      200,
    ],
  ]) {
    const res = response();
    let calls = 0;
    customerProfileHttp(
      { originalUrl: path + "?fields=+metadata", method: "POST", body },
      res,
      () => calls++,
    );
    assert.equal(res.statusCode, status);
    assert.equal(calls, status === 200 ? 1 : 0);
    assert.equal(res.headers["Cache-Control"], "private, no-store");
    if (calls) {
      res.json({ customer: { id: "cus_1", metadata: { private: true } } });
      assert.deepEqual(res.body, { customer: { id: "cus_1" } });
    }
  }
});

test("one-merchant closure is private and independent of rollout flags", () => {
  const res = {
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  closedMerchantAdministration({}, res);
  assert.equal(res.statusCode, 404);
  assert.deepEqual(res.body, { code: "unavailable" });
  assert.equal(res.headers["Cache-Control"], "private, no-store");
  const source = readFileSync(
    new URL("../apps/backend/src/api/middlewares.ts", import.meta.url),
    "utf8",
  );
  for (const matcher of [
    "/auth/user/emailpass/register",
    "/admin/invites",
    "/admin/invites/*",
    "/admin/users",
    "/admin/users/*",
  ])
    assert.ok(source.includes(`matcher: "${matcher}"`));
});

const { productionSecurityIssues, assertProductionSecurity } = load(
  "lib/production-security.ts",
);
function productionEnv() {
  const { randomBytes } = require("node:crypto");
  return {
    NODE_ENV: "production",
    AUTH_RATE_LIMIT_ENABLED: "true",
    MERCHANT_AUTH_SECURITY_ENABLED: "true",
    CUSTOMER_AUTH_SECURITY_ENABLED: "true",
    ...Object.fromEntries(
      [
        "JWT_SECRET",
        "COOKIE_SECRET",
        "AUTH_RATE_LIMIT_SECRET",
        "MERCHANT_AUTH_BRIDGE_SECRET",
        "CUSTOMER_AUTH_BRIDGE_SECRET",
      ].map((key) => [key, randomBytes(32).toString("hex")]),
    ),
    MERCHANT_DASHBOARD_ORIGIN: "https://admin.merchant.com",
    CUSTOMER_STOREFRONT_ORIGIN: "https://shop.merchant.com",
    DATABASE_URL:
      "postgres://merchant:private-synthetic@postgres:5432/merchant",
    REDIS_URL: "redis://:private-synthetic@redis:6379",
  };
}
test("production boot refuses disabled session fences/abuse control and compile placeholders without requiring provider keys", () => {
  const valid = productionEnv();
  assert.deepEqual(productionSecurityIssues(valid), []);
  assert.doesNotThrow(() =>
    assertProductionSecurity({
      ...valid,
      MERCHANT_AUTH_EMAIL_ENABLED: "false",
      CUSTOMER_AUTH_EMAIL_ENABLED: "false",
    }),
  );
  assert.deepEqual(productionSecurityIssues({ NODE_ENV: "test" }), []);
  assert.deepEqual(productionSecurityIssues({ NODE_ENV: "development" }), []);
  for (const field of [
    "AUTH_RATE_LIMIT_ENABLED",
    "MERCHANT_AUTH_SECURITY_ENABLED",
    "CUSTOMER_AUTH_SECURITY_ENABLED",
  ])
    for (const value of [undefined, "false", "TRUE"])
      assert.ok(
        productionSecurityIssues({ ...valid, [field]: value }).includes(field),
      );
  for (const field of [
    "JWT_SECRET",
    "COOKIE_SECRET",
    "AUTH_RATE_LIMIT_SECRET",
    "MERCHANT_AUTH_BRIDGE_SECRET",
    "CUSTOMER_AUTH_BRIDGE_SECRET",
  ])
    for (const value of [
      "",
      "compile-placeholder-not-a-runtime-secret",
      "a".repeat(64),
      valid[field] + "\n",
    ])
      assert.ok(
        productionSecurityIssues({ ...valid, [field]: value }).includes(field),
      );
});
test("production boot validates independent secrets, trusted origins and durable authenticated services without leaking values", async () => {
  const valid = productionEnv();
  const reused = { ...valid, COOKIE_SECRET: valid.JWT_SECRET };
  assert.ok(productionSecurityIssues(reused).includes("COOKIE_SECRET"));
  for (const field of [
    "CUSTOMER_STOREFRONT_ORIGIN",
    "MERCHANT_DASHBOARD_ORIGIN",
  ])
    for (const value of [
      "http://merchant.com",
      "https://user:pass@merchant.com",
      "https://merchant.com/path",
      "https://merchant.com/",
      "https://store.example.com",
      "https://localhost",
    ])
      assert.ok(
        productionSecurityIssues({ ...valid, [field]: value }).includes(field),
      );
  for (const field of ["DATABASE_URL", "REDIS_URL"])
    for (const value of [
      "",
      "not-a-url",
      "https://private.example",
      "redis://redis:6379",
    ])
      assert.ok(
        productionSecurityIssues({ ...valid, [field]: value }).includes(field),
      );
  try {
    assertProductionSecurity({
      ...valid,
      REDIS_URL: "https://username:PRIVATE_SENTINEL@merchant.com",
      JWT_SECRET: "PRIVATE_SENTINEL",
    });
    assert.fail("must refuse");
  } catch (error) {
    assert.equal(error.message.includes("PRIVATE_SENTINEL"), false);
  }
  let called = 0;
  const loader = load(
    "modules/merchant-security/loaders/production-security.ts",
    {
      "../../../lib/production-security": {
        assertProductionSecurity() {
          called++;
          throw Error("REFUSED");
        },
      },
    },
  );
  await assert.rejects(loader.default(), /REFUSED/);
  assert.equal(called, 1);
});

test("security admission is registered as a Medusa module loader rather than an unexecuted application folder or swallowed lifecycle hook", () => {
  const loader = () => {};
  const definition = load("modules/merchant-security/index.ts", {
    "@medusajs/framework/utils": {
      Module: (name, definition) => {
        assert.equal(name, "merchantSecurity");
        return definition;
      },
    },
    "./service": { default: class {} },
    "./loaders/production-security": { default: loader },
  });
  assert.deepEqual(definition.default.loaders, [loader]);
});

test("customer profile guard restricts private/large query relations both before and after native field transformation", () => {
  const req = {
    originalUrl: "/store/customers/me",
    method: "GET",
    disallowed: ["already_private"],
    queryConfig: {
      fields: [
        "id",
        "email",
        "metadata",
        "orders",
        "*orders",
        "orders.items.metadata",
        "addresses.id",
        "addresses.metadata",
        "addresses.metadata.note",
      ],
    },
  };
  const res = { setHeader() {}, json() {} };
  customerProfileHttp(req, res, () => {});
  assert.deepEqual(req.queryConfig.fields, ["id", "email", "addresses.id"]);
  for (const key of [
    "already_private",
    "metadata",
    "orders",
    "addresses.metadata",
    "addresses.customer_id",
  ])
    assert.ok(req.disallowed.includes(key));
});
