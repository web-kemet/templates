// Loopback-only HTTP harness: real Express JSON parser/native Medusa authentication/route handlers.
// NOT full Medusa startup/router discovery, a real user/auth DB, or browser/production proxy acceptance.
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  Module = require("node:module"),
  { randomBytes } = require("node:crypto");
const backend = Module.createRequire(path.resolve("apps/backend/package.json"));
const framework = Module.createRequire(
  backend.resolve("@medusajs/framework/http"),
);
const express = framework("express");
const { authenticate } = backend("@medusajs/framework/http");
const { Modules, ContainerRegistrationKeys, generateJwtToken } = backend(
  "@medusajs/framework/utils",
);
const jwtSecret = randomBytes(32).toString("hex");
const claims = {
  actor_type: "user",
  actor_id: "user_owner",
  auth_identity_id: "auth_owner",
};
const token = (extra = {}, expiresIn = "5m") =>
  generateJwtToken({ ...claims, ...extra }, { secret: jwtSecret, expiresIn });
const origin = "https://dashboard.example.test";
const bodies = [
  {
    revision: 0,
    password: "synthetic-password",
    api_key: "synthetic-api-key-not-live",
    ipn_secret: "synthetic-ipn-secret-not-live-123456789",
  },
  {
    revision: 0,
    password: "synthetic-password",
    confirmation: "disable_draft",
  },
  {
    revision: 0,
    password: "synthetic-password",
    confirmation: "check_merchant_read",
  },
];
const urls = [
  "/admin/payment-connection",
  "/admin/payment-connection/disable",
  "/admin/payment-connection/check",
];
test(
  "settings native-auth HTTP harness on disposable loopback listener",
  { timeout: 30000 },
  async (t) => {
    const env = {
      GATEWAY_SETTINGS_DRAFT_ENABLED: "true",
      GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED: "true",
      GATEWAY_SETTINGS_OWNER_IDS: "user_owner",
      MERCHANT_DASHBOARD_ORIGIN: origin,
      PAYMENT_INSTALLATION_ID: "http-harness",
      PAYMENT_CREDENTIAL_ACTIVE_KEY_ID: "harness_key",
      PAYMENT_CREDENTIAL_KEYS: JSON.stringify({
        harness_key: randomBytes(32).toString("base64"),
      }),
    };
    const previous = Object.fromEntries(
      Object.keys(env).map((k) => [k, process.env[k]]),
    );
    Object.assign(process.env, env);
    const calls = [];
    const projection = {
      revision: 1,
      state: "configured",
      draft_only: true,
      activation_allowed: false,
    };
    const repository = {
      admitConnectionStepup: async () => calls.push("admit"),
      readConnectionDraft: async () => {
        calls.push("read");
        return projection;
      },
      ...Object.fromEntries(
        [
          "saveConnectionDraft",
          "disableConnectionDraft",
          "checkConnectionMerchantRead",
        ].map((name) => [
          name,
          async () => {
            calls.push(name);
            return projection;
          },
        ]),
      ),
    };
    const scope = {
      resolve(key) {
        if (key === ContainerRegistrationKeys.LOGGER) return { debug() {} };
        if (key === ContainerRegistrationKeys.CONFIG_MODULE)
          return { projectConfig: { http: { jwtSecret } } };
        if (key === Modules.USER)
          return {
            retrieveUser: async () => ({
              id: "user_owner",
              email: "synthetic@example.test",
            }),
          };
        if (key === Modules.AUTH)
          return {
            retrieveAuthIdentity: async () => ({
              id: "auth_owner",
              app_metadata: { user_id: "user_owner" },
            }),
            authenticate: async (_provider, { body }) => {
              calls.push("password");
              return {
                success: body.password === "synthetic-password",
                authIdentity: { id: "auth_owner" },
              };
            },
            listAuthMfa: async () => [],
          };
        throw Error("Unexpected harness service");
      },
    };
    const app = express();
    app.disable("x-powered-by");
    // This synthetic session exists only in tests. No bypass/header is added to the application.
    app.use((req, _res, next) => {
      req.scope = scope;
      if (req.headers.cookie === "harness-session=owner")
        req.session = { auth_context: { ...claims } };
      next();
    });
    app.use(
      "/admin/payment-connection",
      authenticate("user", ["session", "bearer"]),
    );
    const definitions =
      require("../apps/backend/.medusa/server/src/api/middlewares.js").default
        .routes;
    for (let i = 0; i < urls.length; i++) {
      const filename = path.resolve(
        "apps/backend/.medusa/server/src/api",
        urls[i].slice(1),
        "route.js",
      );
      const m = new Module(filename);
      m.filename = filename;
      m.paths = Module._nodeModulePaths(path.dirname(filename));
      const normal = m.require.bind(m);
      m.require = (name) =>
        name.endsWith("/payment-connection/repository")
          ? repository
          : normal(name);
      m._compile(fs.readFileSync(filename, "utf8"), filename);
      const definition = definitions.find(
        (route) => route.matcher === urls[i] && route.methods.includes("POST"),
      );
      assert.equal(definition?.bodyParser?.sizeLimit, "4kb");
      app.post(
        urls[i],
        express.json({ limit: definition.bodyParser.sizeLimit, strict: true }),
        m.exports.POST,
      );
      if (i === 0) app.get(urls[i], m.exports.GET);
    }
    app.use((err, _req, res, _next) =>
      res.status(err.status === 413 ? 413 : 400).json({
        code: err.status === 413 ? "body_too_large" : "invalid_request_body",
      }),
    );
    let server;
    try {
      server = await new Promise((resolve, reject) => {
        const s = app.listen(0, "127.0.0.1", () => resolve(s));
        s.once("error", reject);
      });
      const base = `http://127.0.0.1:${server.address().port}`;
      async function post(
        i,
        { headers = {}, body = bodies[i], raw, auth = token() } = {},
      ) {
        return fetch(base + urls[i], {
          method: "POST",
          headers: {
            "content-type": "application/json",
            ...(auth ? { authorization: `Bearer ${auth}` } : {}),
            ...headers,
          },
          body: raw ?? JSON.stringify(body),
          redirect: "error",
          signal: AbortSignal.timeout(5000),
        });
      }
      await t.test(
        "normal Node server-to-server requests reach authenticated operations",
        async () => {
          for (let i = 0; i < urls.length; i++) {
            calls.length = 0;
            const response = await post(i);
            assert.equal(response.status, 200);
            assert.equal(
              response.headers.get("cache-control"),
              "private, no-store",
            );
            assert.equal((await response.json()).activation_allowed, false);
            assert.deepEqual(calls, [
              "admit",
              "password",
              [
                "saveConnectionDraft",
                "disableConnectionDraft",
                "checkConnectionMerchantRead",
              ][i],
            ]);
          }
        },
      );
      await t.test(
        "native middleware rejects absent/expired/customer/incomplete-MFA Bearers",
        async () => {
          for (const auth of [
            null,
            "not-a-jwt",
            token({}, -1),
            token({ actor_type: "customer" }),
            token({ mfa_enabled: true }),
          ]) {
            calls.length = 0;
            const response = await post(0, { auth });
            assert.equal(response.status, 401);
            await response.arrayBuffer();
            assert.deepEqual(calls, []);
          }
        },
      );
      await t.test(
        "real native session preference cannot rescue a bad or wrong-identity Bearer",
        async () => {
          for (const auth of [
            "not-a-jwt",
            token({ auth_identity_id: "auth_other" }),
            token({}, -1),
          ]) {
            calls.length = 0;
            const response = await post(0, {
              auth,
              headers: { cookie: "harness-session=owner" },
            });
            assert.equal(response.status, 409);
            assert.ok(!(await response.text()).includes("synthetic"));
            assert.deepEqual(calls, []);
          }
        },
      );
      await t.test(
        "trusted browser origin passes; cross-site/null/untrusted origins fail",
        async () => {
          let response = await post(0, {
            headers: { origin, "sec-fetch-site": "same-site" },
          });
          assert.equal(response.status, 200);
          await response.arrayBuffer();
          for (const headers of [
            { origin: "https://evil.test" },
            { origin: "null" },
            { origin, "sec-fetch-site": "cross-site" },
            { "sec-fetch-site": "same-origin" },
          ]) {
            calls.length = 0;
            response = await post(0, { headers });
            assert.equal(response.status, 409);
            await response.arrayBuffer();
            assert.deepEqual(calls, []);
          }
        },
      );
      await t.test(
        "4 KiB JSON limit and malformed JSON reject before password or persistence",
        async () => {
          for (let i = 0; i < urls.length; i++) {
            calls.length = 0;
            let response = await post(i, {
              raw: JSON.stringify({ ...bodies[i], padding: "x".repeat(5000) }),
            });
            assert.equal(response.status, 413);
            assert.equal((await response.json()).code, "body_too_large");
            assert.deepEqual(calls, []);
            response = await post(i, {
              raw: '{"password":"synthetic-malformed"',
            });
            assert.equal(response.status, 400);
            assert.ok(!(await response.text()).includes("synthetic"));
            assert.deepEqual(calls, []);
          }
        },
      );
      await t.test(
        "form content types and wrong passwords cannot perform operations",
        async () => {
          for (let i = 0; i < urls.length; i++) {
            calls.length = 0;
            let response = await post(i, {
              headers: { "content-type": "application/x-www-form-urlencoded" },
              raw: "password=synthetic-password&revision=0",
            });
            assert.equal(response.status, 409);
            await response.arrayBuffer();
            assert.deepEqual(calls, []);
            response = await post(i, {
              body: { ...bodies[i], password: "wrong-synthetic-password" },
            });
            assert.equal(response.status, 409);
            await response.arrayBuffer();
            assert.deepEqual(calls, ["admit", "password"]);
          }
        },
      );
      await t.test(
        "owner GET is private; anonymous and customer GET fail native authentication",
        async () => {
          for (const [auth, status] of [
            [null, 401],
            [token({ actor_type: "customer" }), 401],
            [token(), 200],
          ]) {
            calls.length = 0;
            const response = await fetch(base + urls[0], {
              headers: auth ? { authorization: `Bearer ${auth}` } : {},
              signal: AbortSignal.timeout(5000),
            });
            assert.equal(response.status, status);
            if (status === 200) {
              assert.equal(
                response.headers.get("cache-control"),
                "private, no-store",
              );
              assert.deepEqual(calls, ["read"]);
            } else assert.deepEqual(calls, []);
            await response.arrayBuffer();
          }
        },
      );
    } finally {
      if (server)
        await new Promise((resolve, reject) => {
          server.close((err) => (err ? reject(err) : resolve()));
          server.closeIdleConnections();
        });
      for (const [k, v] of Object.entries(previous))
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
    }
  },
);
