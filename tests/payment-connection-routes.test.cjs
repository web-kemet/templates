// Direct route-handler tests, with real origin/body/owner/step-up code and mocked native services/repository.
// Does not certify Medusa JWT middleware, CORS/body-parser order, a network server or browser behavior.
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  Module = require("node:module"),
  { randomBytes } = require("node:crypto");
const root = path.resolve("apps/backend/.medusa/server/src");
const backendRequire = Module.createRequire(
  path.resolve("apps/backend/package.json"),
);
const { Modules, ContainerRegistrationKeys, generateJwtToken } = backendRequire(
  "@medusajs/framework/utils",
);
const jwtSecret = randomBytes(32).toString("hex");
const jwt = (payload = {}, secret = jwtSecret, expiresIn = "5m") =>
  generateJwtToken(
    {
      actor_type: "user",
      actor_id: "user_owner",
      auth_identity_id: "auth_owner",
      ...payload,
    },
    { secret, expiresIn },
  );
const calls = [];
const repo = {
  admitConnectionStepup: async () => calls.push("admit"),
  readConnectionDraft: async () => {
    calls.push("read");
    return { revision: 0, draft_only: true, activation_allowed: false };
  },
  saveConnectionDraft: async () => {
    calls.push("save");
    return { revision: 1, draft_only: true, activation_allowed: false };
  },
  disableConnectionDraft: async () => {
    calls.push("disable");
    return { revision: 1, draft_only: true, activation_allowed: false };
  },
  checkConnectionMerchantRead: async () => {
    calls.push("check");
    return { revision: 1, draft_only: true, activation_allowed: false };
  },
};
function load(suffix) {
  const file = path.join(
      root,
      "api/admin/payment-connection",
      suffix,
      "route.js",
    ),
    m = new Module(file);
  m.filename = file;
  m.paths = Module._nodeModulePaths(path.dirname(file));
  const normal = m.require.bind(m);
  m.require = (name) =>
    name.endsWith("/payment-connection/repository") ? repo : normal(name);
  m._compile(fs.readFileSync(file, "utf8"), file);
  return m.exports;
}
const routes = [load(""), load("disable"), load("check")];
function response() {
  return {
    code: 200,
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.code = code;
      return this;
    },
    json(data) {
      this.data = data;
      return this;
    },
  };
}
function request(body) {
  return {
    headers: {
      authorization: `Bearer ${jwt()}`,
      "content-type": "application/json",
    },
    auth_context: {
      actor_type: "user",
      actor_id: "user_owner",
      auth_identity_id: "auth_owner",
    },
    body,
    scope: {
      resolve(key) {
        if (key === ContainerRegistrationKeys.CONFIG_MODULE)
          return { projectConfig: { http: { jwtSecret } } };
        if (key === ContainerRegistrationKeys.LOGGER) return { debug() {} };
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
            authenticate: async () => {
              calls.push("password");
              return { success: true, authIdentity: { id: "auth_owner" } };
            },
            listAuthMfa: async () => [],
          };
        throw Error("Unexpected service");
      },
    },
  };
}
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
test("settings route security boundary with synthetic fixtures", async (t) => {
  const config = {
    GATEWAY_SETTINGS_DRAFT_ENABLED: "true",
    GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED: "true",
    GATEWAY_SETTINGS_OWNER_IDS: "user_owner",
    MERCHANT_DASHBOARD_ORIGIN: "https://dashboard.example.test",
    PAYMENT_INSTALLATION_ID: "synthetic-installation",
    PAYMENT_CREDENTIAL_ACTIVE_KEY_ID: "synthetic_key",
    PAYMENT_CREDENTIAL_KEYS: JSON.stringify({
      synthetic_key: randomBytes(32).toString("base64"),
    }),
  };
  const old = Object.fromEntries(
    Object.keys(config).map((k) => [k, process.env[k]]),
  );
  Object.assign(process.env, config);
  try {
    await t.test(
      "all writes reauthenticate before repository operation and return no secrets",
      async () => {
        for (let i = 0; i < routes.length; i++) {
          calls.length = 0;
          const res = response();
          await routes[i].POST(request(bodies[i]), res);
          assert.equal(res.code, 200);
          assert.deepEqual(calls, [
            "admit",
            "password",
            ["save", "disable", "check"][i],
          ]);
          assert.equal(res.headers["Cache-Control"], "private, no-store");
          assert.ok(!JSON.stringify(res.data).includes("synthetic"));
        }
      },
    );
    await t.test(
      "bad origin or malformed body never consumes password throttle or calls repository",
      async () => {
        for (let i = 0; i < routes.length; i++)
          for (const mutate of [
            (req) => (req.headers.origin = "https://evil.test"),
            (req) => (req.headers["sec-fetch-site"] = "cross-site"),
            (req) => (req.headers["content-type"] = "text/plain"),
            (req) => (req.body.extra = "not-allowed"),
            (req) => (req.body.revision = 2147483647),
          ]) {
            calls.length = 0;
            const req = request({ ...bodies[i] });
            mutate(req);
            const res = response();
            await routes[i].POST(req, res);
            assert.equal(res.code, 409);
            assert.deepEqual(calls, []);
            assert.ok(!JSON.stringify(res.data).includes("synthetic"));
          }
      },
    );
    await t.test(
      "non-owner, customer, cookie-only and mismatched native user identity fail closed",
      async () => {
        for (let i = 0; i < routes.length; i++)
          for (const mutate of [
            (req) => (req.auth_context.actor_id = "user_other"),
            (req) => (req.auth_context.actor_type = "customer"),
            (req) => delete req.headers.authorization,
            ...[
              [Modules.USER, "retrieveUser", { id: "user_other" }],
              [
                Modules.AUTH,
                "retrieveAuthIdentity",
                { id: "auth_other", app_metadata: { user_id: "user_owner" } },
              ],
              [
                Modules.AUTH,
                "retrieveAuthIdentity",
                { id: "auth_owner", app_metadata: { user_id: "user_other" } },
              ],
            ].map(([target, method, value]) => (req) => {
              const resolve = req.scope.resolve;
              req.scope.resolve = (key) => {
                const service = resolve(key);
                if (key === target) service[method] = async () => value;
                return service;
              };
            }),
          ]) {
            calls.length = 0;
            const req = request({ ...bodies[i] });
            mutate(req);
            const res = response();
            await routes[i].POST(req, res);
            assert.equal(res.code, 409);
            assert.deepEqual(calls, []);
          }
      },
    );
    await t.test(
      "password failure cannot reach save, disable or provider check",
      async () => {
        for (let i = 0; i < routes.length; i++) {
          calls.length = 0;
          const req = request({ ...bodies[i] }),
            resolve = req.scope.resolve;
          req.scope.resolve = (key) => {
            const service = resolve(key);
            if (key === Modules.AUTH)
              service.authenticate = async () => {
                calls.push("bad-password");
                throw Error("synthetic secret must not escape");
              };
            return service;
          };
          const res = response();
          await routes[i].POST(req, res);
          assert.equal(res.code, 409);
          assert.deepEqual(calls, ["admit", "bad-password"]);
          assert.ok(!JSON.stringify(res.data).includes("synthetic"));
        }
      },
    );
    await t.test(
      "actual bearer cannot fall back to an owner cookie/session",
      async () => {
        const tokens = [
          jwt({ purpose: "reset" }),
          "synthetic-not-a-jwt",
          jwt({}, randomBytes(32).toString("hex")),
          jwt({}, jwtSecret, -1),
          jwt({ actor_type: "customer" }),
          jwt({ actor_id: "user_other" }),
          jwt({ auth_identity_id: "auth_other" }),
          jwt({ actor_id: "", mfa_enabled: true }),
          jwt({ mfa_enabled: true }),
          jwt({ mfa_enabled: true, mfa_challenge_completed_at: "invalid" }),
          jwt({
            mfa_enabled: true,
            mfa_challenge_completed_at: new Date(
              Date.now() + 60000,
            ).toISOString(),
          }),
        ];
        for (const token of tokens) {
          calls.length = 0;
          const req = request({ ...bodies[0] });
          req.headers.authorization = `Bearer ${token}`;
          req.session = { auth_context: { ...req.auth_context } };
          const res = response();
          await routes[0].POST(req, res);
          assert.equal(res.code, 409);
          assert.deepEqual(calls, []);
          const getRes = response();
          await routes[0].GET(req, getRes);
          assert.equal(getRes.code, 403);
          assert.deepEqual(calls, []);
        }
        const req = request({ ...bodies[0] });
        req.headers.authorization = `Bearer ${jwt({ mfa_enabled: true, mfa_challenge_completed_at: new Date(Date.now() - 1000).toISOString() })}`;
        calls.length = 0;
        const res = response();
        await routes[0].POST(req, res);
        assert.equal(res.code, 200);
        assert.deepEqual(calls, ["admit", "password", "save"]);
      },
    );
    await t.test(
      "disabled draft/probe flags reject before throttle",
      async () => {
        for (const [flag, indices] of [
          ["GATEWAY_SETTINGS_DRAFT_ENABLED", [0, 1, 2]],
          ["GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED", [2]],
        ]) {
          process.env[flag] = "false";
          try {
            for (const i of indices) {
              calls.length = 0;
              const res = response();
              await routes[i].POST(request({ ...bodies[i] }), res);
              assert.equal(res.code, 409);
              assert.deepEqual(calls, []);
            }
          } finally {
            process.env[flag] = "true";
          }
        }
      },
    );
    await t.test(
      "GET is owner-only and no-store without demanding a write media type",
      async () => {
        calls.length = 0;
        const req = request();
        delete req.headers["content-type"];
        let res = response();
        await routes[0].GET(req, res);
        assert.equal(res.code, 200);
        assert.deepEqual(calls, ["read"]);
        req.auth_context.actor_id = "user_other";
        calls.length = 0;
        res = response();
        await routes[0].GET(req, res);
        assert.equal(res.code, 403);
        assert.deepEqual(calls, []);
      },
    );
  } finally {
    for (const [k, v] of Object.entries(old))
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
  }
});
