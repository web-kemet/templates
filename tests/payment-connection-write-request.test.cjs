const test = require("node:test"),
  assert = require("node:assert/strict");
const base = "../apps/backend/.medusa/server/src/lib/payment-connection/";
const {
  connectionDashboardOrigin,
  assertConnectionWriteRequest: check,
} = require(base + "write-request.js");
const { connectionCommand: parse } = require(base + "commands.js");
const env = { MERCHANT_DASHBOARD_ORIGIN: "https://dashboard.example.test" };
const server = {
  "content-type": "application/json",
  authorization: "Bearer synthetic-token",
};
test("trusted canonical HTTPS origin is installation configuration, never request Host", () => {
  assert.equal(connectionDashboardOrigin(env), env.MERCHANT_DASHBOARD_ORIGIN);
  for (const value of [
    "",
    "null",
    "http://dashboard.example.test",
    "https://dashboard.example.test/",
    "https://dashboard.example.test/path",
    "https://user:pass@dashboard.example.test",
    "https://dashboard.example.test?x=1",
    "https://dashboard.example.test#x",
    "https://dashboard.example.test:443",
  ])
    assert.throws(() =>
      connectionDashboardOrigin({ MERCHANT_DASHBOARD_ORIGIN: value }),
    );
});
test("server-side bearer JSON requests and explicitly trusted browser origins pass", () => {
  check({ ...server, "sec-fetch-mode": "cors" }, env);
  for (const site of [undefined, "same-site", "same-origin", "none"])
    check(
      {
        ...server,
        origin: env.MERCHANT_DASHBOARD_ORIGIN,
        ...(site ? { "sec-fetch-site": site } : {}),
      },
      env,
    );
  check(
    {
      ...server,
      "content-type": "application/json; charset=UTF-8",
      origin: env.MERCHANT_DASHBOARD_ORIGIN,
    },
    env,
  );
});
test("untrusted/null/duplicate origins, forged proxy hosts and browser no-Origin cannot write", () => {
  for (const origin of [
    "null",
    "https://evil.test",
    "https://dashboard.example.test.evil.test",
    "https://dashboard.example.test/",
    "https://dashboard.example.test, https://evil.test",
    ["https://dashboard.example.test"],
  ])
    assert.throws(() =>
      check(
        {
          ...server,
          origin,
          host: "dashboard.example.test",
          "x-forwarded-host": "dashboard.example.test",
          referer: env.MERCHANT_DASHBOARD_ORIGIN,
        },
        env,
      ),
    );
  for (const site of [
    "cross-site",
    "same-site",
    "same-origin",
    "none",
    ["same-site"],
  ])
    assert.throws(() => check({ ...server, "sec-fetch-site": site }, env));
  assert.throws(() =>
    check(
      {
        ...server,
        origin: env.MERCHANT_DASHBOARD_ORIGIN,
        "sec-fetch-site": "cross-site",
      },
      env,
    ),
  );
  assert.throws(() =>
    check(
      {
        ...server,
        origin: env.MERCHANT_DASHBOARD_ORIGIN,
        "sec-fetch-site": ["same-site"],
      },
      env,
    ),
  );
});
test("simple-form/missing/ambiguous media types and cookie-only authentication reject", () => {
  for (const type of [
    undefined,
    "text/plain",
    "application/x-www-form-urlencoded",
    "application/json; charset=ascii",
    "application/json, text/plain",
    ["application/json"],
  ])
    assert.throws(() => check({ ...server, "content-type": type }, env));
  for (const authorization of [
    undefined,
    "Basic token",
    "Bearer a b",
    ["Bearer token"],
  ])
    assert.throws(() =>
      check(
        { ...server, authorization, cookie: "bubbles-merchant=synthetic" },
        env,
      ),
    );
});
const command = {
  revision: 0,
  password: "synthetic-password",
  mfa_code: "123456",
};
test("strict commands bound revisions and optional TOTP without accepting arbitrary action fields", () => {
  for (const kind of ["disable", "check"]) {
    const b = {
      ...command,
      confirmation:
        kind === "disable" ? "disable_draft" : "check_merchant_read",
    };
    assert.equal(parse(kind, b).revision, 0);
    for (const delta of [
      { revision: 2147483647 },
      { revision: -1 },
      { revision: "0" },
      { revision: 0.5 },
      { password: "" },
      { password: "x".repeat(129) },
      { mfa_code: null },
      { mfa_code: "recovery-code" },
      { confirmation: "enable" },
      { api_host: "https://evil.test" },
      { api_key: "sensitive-should-not-be-accepted" },
    ])
      assert.throws(() => parse(kind, { ...b, ...delta }));
    const { mfa_code, ...without } = b;
    assert.equal(parse(kind, without).mfa_code, "");
  }
  const b = {
    ...command,
    api_key: "synthetic-api-key-not-live",
    ipn_secret: "synthetic-ipn-secret-not-live-123456789",
  };
  assert.equal(parse("save", b).api_key, b.api_key);
  for (const delta of [
    { api_key: "short" },
    { ipn_secret: "short" },
    { operation: "enable" },
  ])
    assert.throws(() => parse("save", { ...b, ...delta }));
  for (const b of [null, [], {}, Object.create({ revision: 0 })])
    assert.throws(() => parse("save", b));
});
