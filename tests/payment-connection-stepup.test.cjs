const test = require("node:test");
const assert = require("node:assert/strict");
const {
  confirmFreshConnectionStepup: confirm,
} = require("../apps/backend/.medusa/server/src/lib/payment-connection/stepup.js");
const now = 1800000000000;
function fixture(changes = {}) {
  const challenge = {
    id: "authmfachal_test",
    auth_identity_id: "auth_test",
    auth_provider: "emailpass",
    methods: ["totp"],
    expires_at: new Date(now + 60000),
    completed_at: null,
    ...changes,
  };
  let calls = 0;
  const auth = {
    authenticate: async () => ({
      success: true,
      authIdentity: { id: "auth_test" },
      mfaChallenge: challenge,
    }),
    listAuthMfa: async () => [{ id: "factor" }],
    verifyAuthMfaChallenge: async (input) => {
      calls++;
      assert.deepEqual(input, {
        id: "authmfachal_test",
        auth_identity_id: "auth_test",
        method: "totp",
        code: "123456",
      });
      return { ...challenge, completed_at: new Date(now) };
    },
  };
  return { auth, calls: () => calls };
}
test("fresh identity-bound TOTP uses only newly authenticated challenge", async () => {
  const f = fixture();
  assert.deepEqual(
    await confirm(
      f.auth,
      "auth_test",
      "a@b.test",
      "password",
      "123456",
      () => now,
    ),
    { method: "password_totp" },
  );
  assert.equal(f.calls(), 1);
});
test("bad challenge identity, provider, expiry, state or method never verifies", async () => {
  for (const delta of [
    { auth_identity_id: "auth_other" },
    { auth_provider: "other" },
    { expires_at: new Date(now) },
    { expires_at: "bad" },
    { completed_at: new Date(now) },
    { methods: ["recovery_code"] },
    { id: "../bad" },
  ]) {
    const f = fixture(delta);
    await assert.rejects(
      confirm(f.auth, "auth_test", "a@b.test", "password", "123456", () => now),
      /Reauthentication required/,
    );
    assert.equal(f.calls(), 0);
  }
});
test("wrong password identity and missing or malformed TOTP fail closed", async () => {
  for (const code of ["", "12345", "recover-code", "123456789"]) {
    const f = fixture();
    await assert.rejects(
      confirm(f.auth, "auth_test", "a@b.test", "password", code, () => now),
    );
    assert.equal(f.calls(), 0);
  }
  const f = fixture();
  f.auth.authenticate = async () => ({
    success: true,
    authIdentity: { id: "auth_other" },
  });
  await assert.rejects(
    confirm(f.auth, "auth_test", "a@b.test", "password", "123456", () => now),
  );
});
test("enabled MFA without native challenge never downgrades to password", async () => {
  const f = fixture();
  f.auth.authenticate = async () => ({
    success: true,
    authIdentity: { id: "auth_test" },
  });
  await assert.rejects(
    confirm(f.auth, "auth_test", "a@b.test", "password", "", () => now),
  );
  f.auth.listAuthMfa = async () => [];
  assert.deepEqual(
    await confirm(f.auth, "auth_test", "a@b.test", "password", "", () => now),
    { method: "password" },
  );
});
test("incomplete, stale, wrong-identity and expired verification results fail closed", async () => {
  for (const delta of [
    { completed_at: null },
    { completed_at: new Date(now - 1) },
    { completed_at: new Date(now + 1) },
    { id: "authmfachal_other" },
    { auth_identity_id: "auth_other" },
    { auth_provider: "other" },
  ]) {
    const f = fixture();
    f.auth.verifyAuthMfaChallenge = async () => ({
      id: "authmfachal_test",
      auth_identity_id: "auth_test",
      auth_provider: "emailpass",
      completed_at: new Date(now),
      ...delta,
    });
    await assert.rejects(
      confirm(f.auth, "auth_test", "a@b.test", "password", "123456", () => now),
    );
  }
});
