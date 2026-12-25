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
const { privateHttp, closedRawOrder } = load("lib/private-http.ts");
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
    "../lib/private-http": { privateHttp, closedRawOrder },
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
