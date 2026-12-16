// Isolated transport simulation: no HTTP server, DB, credential or native login calls.
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  Module = require("node:module");
const ts = require("../apps/backend/node_modules/typescript");
const m = new Module(__filename);
m._compile(
  ts.transpileModule(
    fs.readFileSync("apps/dashboard/lib/merchant-login-flow.ts", "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText,
  __filename,
);
const { merchantLoginFlow: login } = m.exports;
const challenge = {
  id: "authmfachal_test",
  methods: ["totp"],
  expires_at: new Date(Date.now() + 60000).toISOString(),
};
function fixture(responses) {
  const calls = [];
  return {
    calls,
    fetch: async (url, init) => {
      calls.push({ url, init });
      return { ok: true, json: async () => responses.shift() };
    },
  };
}
test("password-only login returns final token without MFA request", async () => {
  const f = fixture([{ token: "final" }]);
  assert.equal(
    await login("https://backend.test", "a@b.test", "password", "", f.fetch),
    "final",
  );
  assert.equal(f.calls.length, 1);
});
test("MFA partial token is used only for server verification; only completed token returns", async () => {
  const f = fixture([
    { token: "partial", mfa_required: true, mfa_challenge: challenge },
    { token: "final" },
  ]);
  assert.equal(
    await login(
      "https://backend.test",
      "a@b.test",
      "password",
      "123456",
      f.fetch,
    ),
    "final",
  );
  assert.equal(
    f.calls[1].url,
    "https://backend.test/auth/mfa/challenges/authmfachal_test/verify",
  );
  assert.equal(f.calls[1].init.headers.authorization, "Bearer partial");
  assert.deepEqual(JSON.parse(f.calls[1].init.body), {
    method: "totp",
    code: "123456",
  });
  assert.equal(f.calls[1].init.redirect, "error");
});
test("missing code, wrong method, expiry and malformed ID never return partial token", async () => {
  for (const c of [
    challenge,
    { ...challenge, methods: ["recovery_code"] },
    { ...challenge, expires_at: "bad" },
    { ...challenge, id: "../bad" },
  ]) {
    const f = fixture([
      { token: "partial", mfa_required: true, mfa_challenge: c },
    ]);
    await assert.rejects(
      login(
        "https://backend.test",
        "a@b.test",
        "password",
        c === challenge ? "" : "123456",
        f.fetch,
      ),
      /Login failed/,
    );
    assert.equal(f.calls.length, 1);
  }
});
test("verification-required, ambiguous or incomplete replies fail closed", async () => {
  for (const r of [
    { token: "partial", verification_required: true },
    { token: "partial", mfa_challenge: challenge },
    { token: "partial", mfa_required: "true" },
    {},
  ]) {
    const f = fixture([r]);
    await assert.rejects(
      login("https://backend.test", "a@b.test", "password", "", f.fetch),
    );
  }
  const f = fixture([
    { token: "partial", mfa_required: true, mfa_challenge: challenge },
    { token: "partial", mfa_required: true },
  ]);
  await assert.rejects(
    login("https://backend.test", "a@b.test", "password", "123456", f.fetch),
  );
});
