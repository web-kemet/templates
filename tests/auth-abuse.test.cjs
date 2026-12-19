const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve("apps/backend/package.json"));
const {
  authAbuseConfiguration,
  authAbuseTarget,
  authPeer,
  authAbuseMiddleware,
} = req("./.medusa/server/src/lib/auth-abuse.js");
test("abuse guard config is explicit and requires an independent private secret", () => {
  assert.equal(authAbuseConfiguration({}), null);
  const env = {
    AUTH_RATE_LIMIT_ENABLED: "true",
    AUTH_RATE_LIMIT_SECRET: "a".repeat(64),
  };
  assert.ok(authAbuseConfiguration(env));
  for (const input of [
    { AUTH_RATE_LIMIT_ENABLED: "yes" },
    { ...env, AUTH_RATE_LIMIT_SECRET: "short" },
    { ...env, JWT_SECRET: env.AUTH_RATE_LIMIT_SECRET },
  ])
    assert.throws(() => authAbuseConfiguration(input));
});
test("native password endpoints, GET/callback aliases and unknown actors cannot bypass policy", () => {
  assert.equal(
    authAbuseTarget("/auth/customer/emailpass", "POST").kind,
    "login",
  );
  assert.equal(authAbuseTarget("/auth/user/emailpass", "POST").actor, "user");
  assert.equal(
    authAbuseTarget("/auth/%63ustomer/emailpass/register/?x=1", "POST").kind,
    "register",
  );
  for (const [url, method] of [
    ["/auth/customer/emailpass", "GET"],
    ["/auth/customer/emailpass/callback", "POST"],
    ["/auth/user/emailpass/register", "POST"],
    ["/auth/emailpass/user", "POST"],
    ["/auth/arbitrary/emailpass", "POST"],
  ])
    assert.equal(authAbuseTarget(url, method).kind, "closed");
  assert.equal(
    authAbuseTarget("/auth/customer/emailpass/reset-password", "POST"),
    null,
  );
  assert.equal(authAbuseTarget("/integrations/customer-auth", "POST"), null);
});
test("case-insensitive routing and absolute-form requests receive the same quota policy", () => {
  assert.equal(
    authAbuseTarget("/AUTH/customer/emailpass", "POST").kind,
    "login",
  );
  assert.equal(
    authAbuseTarget("http://backend.invalid/auth/customer/emailpass", "POST")
      .kind,
    "login",
  );
  assert.equal(
    authAbuseTarget("/AUTH/USER/emailpass/register", "POST").kind,
    "closed",
  );
});
test("forwarded headers/Express proxy IP cannot override the direct peer", () => {
  assert.equal(
    authPeer({
      socket: { remoteAddress: "::ffff:192.0.2.10" },
      ip: "198.51.100.4",
      headers: { "x-forwarded-for": "198.51.100.4" },
    }),
    "192.0.2.10",
  );
  assert.equal(
    authPeer({ socket: { remoteAddress: "invalid" } }),
    "unknown-peer",
  );
});
test("counter failures fail closed and do not invoke native authentication", async () => {
  const old = {
    enabled: process.env.AUTH_RATE_LIMIT_ENABLED,
    secret: process.env.AUTH_RATE_LIMIT_SECRET,
  };
  process.env.AUTH_RATE_LIMIT_ENABLED = "true";
  process.env.AUTH_RATE_LIMIT_SECRET = "b".repeat(64);
  try {
    let status,
      next = false;
    const headers = {};
    const res = {
      setHeader(k, v) {
        headers[k] = v;
      },
      status(n) {
        status = n;
        return this;
      },
      json(v) {
        return v;
      },
    };
    await authAbuseMiddleware(
      {
        originalUrl: "/auth/customer/emailpass",
        method: "POST",
        body: { email: "unknown@example.test", password: "wrong-password" },
        socket: { remoteAddress: "127.0.0.1" },
        scope: {
          resolve() {
            throw Error("database unavailable");
          },
        },
      },
      res,
      () => {
        next = true;
      },
    );
    assert.equal(status, 503);
    assert.equal(next, false);
    assert.equal(headers["Retry-After"], "60");
  } finally {
    for (const [key, value] of Object.entries({
      AUTH_RATE_LIMIT_ENABLED: old.enabled,
      AUTH_RATE_LIMIT_SECRET: old.secret,
    }))
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
  }
});

test("shared guard closes native merchant recovery even before email rollout", async () => {
  const { merchantNativeResetGuard } = req(
    "./.medusa/server/src/lib/merchant-email/native-guard.js",
  );
  const old = process.env.AUTH_RATE_LIMIT_ENABLED;
  process.env.AUTH_RATE_LIMIT_ENABLED = "true";
  try {
    let status,
      next = false;
    const res = {
      setHeader() {},
      status(n) {
        status = n;
        return this;
      },
      json(v) {
        return v;
      },
    };
    await merchantNativeResetGuard({}, res, () => {
      next = true;
    });
    assert.equal(status, 404);
    assert.equal(next, false);
  } finally {
    if (old === undefined) delete process.env.AUTH_RATE_LIMIT_ENABLED;
    else process.env.AUTH_RATE_LIMIT_ENABLED = old;
  }
});
