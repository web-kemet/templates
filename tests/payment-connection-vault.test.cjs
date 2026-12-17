// Isolated cryptography/policy tests. Synthetic keys only; no merchant data, DB or provider.
const test = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const base = "../apps/backend/.medusa/server/src/lib/payment-connection/";
const {
  vaultConfiguration,
  sealCredential,
  openCredential,
  validateGatewaySecrets,
} = require(base + "vault.js");
const { draftSaveAllowed, draftProjection } = require(base + "policy.js");
const key1 = randomBytes(32).toString("base64"),
  key2 = randomBytes(32).toString("base64");
const env = {
  PAYMENT_INSTALLATION_ID: "unit-installation",
  PAYMENT_CREDENTIAL_ACTIVE_KEY_ID: "key1",
  PAYMENT_CREDENTIAL_KEYS: JSON.stringify({ key1 }),
};
const context = {
  installation: "unit-installation",
  version: "gcv_" + "a".repeat(32),
  field: "api_key",
};
test("credentials are encrypted with fresh nonces and context authenticated", () => {
  const secret = "unit-fake-api-key-not-live";
  const a = sealCredential(secret, context, env),
    b = sealCredential(secret, context, env);
  assert.equal(openCredential(a, context, env), secret);
  assert.notEqual(a.nonce, b.nonce);
  assert.ok(!JSON.stringify(a).includes(secret));
  for (const patch of [
    { field: "ipn_secret" },
    { version: "gcv_" + "b".repeat(32) },
    { installation: "other-installation" },
  ])
    assert.throws(
      () => openCredential(a, { ...context, ...patch }, env),
      /Payment vault unavailable/,
    );
});
test("tampering, missing keys and another deployment fail closed without plaintext errors", () => {
  const a = sealCredential("unit-secret-not-live", context, env);
  for (const patch of [
    { tag: Buffer.alloc(16).toString("base64url") },
    { ciphertext: a.ciphertext.slice(0, -2) + "XX" },
    { key_id: "missing" },
    { schema: 2 },
    { nonce: "bad" },
  ])
    assert.throws(
      () => openCredential({ ...a, ...patch }, context, env),
      (e) => e.message === "Payment vault unavailable",
    );
  assert.throws(() =>
    openCredential(a, context, {
      ...env,
      PAYMENT_CREDENTIAL_KEYS: JSON.stringify({ key1: key2 }),
    }),
  );
});
test("keyring supports old-version decrypt while sealing only with selected active key", () => {
  const old = sealCredential("unit-old-secret", context, env);
  const rotated = {
    ...env,
    PAYMENT_CREDENTIAL_ACTIVE_KEY_ID: "key2",
    PAYMENT_CREDENTIAL_KEYS: JSON.stringify({ key1, key2 }),
  };
  assert.equal(openCredential(old, context, rotated), "unit-old-secret");
  assert.equal(
    sealCredential("unit-new-secret", context, rotated).key_id,
    "key2",
  );
  assert.throws(() =>
    openCredential(old, context, {
      ...rotated,
      PAYMENT_CREDENTIAL_KEYS: JSON.stringify({ key2 }),
    }),
  );
});
test("configuration refuses missing/malformed/shared keys; input secrets are bounded", () => {
  for (const patch of [
    { PAYMENT_CREDENTIAL_KEYS: "" },
    { PAYMENT_CREDENTIAL_KEYS: "{}" },
    { PAYMENT_CREDENTIAL_KEYS: JSON.stringify({ key1: "short" }) },
    { PAYMENT_CREDENTIAL_KEYS: JSON.stringify({ key1, duplicate: key1 }) },
    { PAYMENT_CREDENTIAL_ACTIVE_KEY_ID: "missing" },
    { JWT_SECRET: key1 },
  ])
    assert.throws(() => vaultConfiguration({ ...env, ...patch }));
  assert.deepEqual(
    validateGatewaySecrets(
      "unit-api-key-not-live",
      "unit-ipn-secret-not-live-".repeat(2),
    ),
    {
      api_key: "unit-api-key-not-live",
      ipn_secret: "unit-ipn-secret-not-live-".repeat(2),
    },
  );
  for (const [api, ipn] of [
    ["short", "a".repeat(32)],
    ["unit-api-key-not-live", "short"],
    ["x".repeat(40), "x".repeat(40)],
    ["unit-api-key-not-live", "x".repeat(32) + "\n"],
  ])
    assert.throws(() => validateGatewaySecrets(api, ipn));
});
test("draft replacement requires exact revision and never accepts live/draining/ready states", () => {
  assert.equal(draftSaveAllowed("disabled", 0, 0), true);
  assert.equal(draftSaveAllowed("configured", 2, 2), true);
  for (const state of ["enabled", "draining", "ready", "unknown"])
    assert.equal(draftSaveAllowed(state, 2, 2), false);
  for (const [rev, expected] of [
    [2, 1],
    [2, "2"],
    [-1, -1],
    [1.5, 1.5],
    [2147483647, 2147483647],
  ])
    assert.equal(draftSaveAllowed("configured", rev, expected), false);
});
test("public projection contains no credential identity/ciphertext/secrets and cannot activate", () => {
  const projection = draftProjection({
    revision: 1,
    state: "configured",
    credential_version_id: "private-version",
    sealed_api_key: "private-ciphertext",
    password: "private-password",
  });
  assert.equal(projection.credential_present, true);
  assert.equal(projection.activation_allowed, false);
  assert.equal(projection.verification, "not_verified");
  for (const value of [
    "private-version",
    "private-ciphertext",
    "private-password",
  ])
    assert.ok(!JSON.stringify(projection).includes(value));
  assert.equal(draftProjection().revision, 0);
});
test("invoice binding secrets authenticate the exact invoice session", () => {
  const bound = {
    ...context,
    field: "invoice_binding_secret",
    invoiceSessionId: "payses_first",
  };
  const sealed = sealCredential(
    "synthetic-independent-invoice-binding-secret",
    bound,
    env,
  );
  assert.equal(
    openCredential(sealed, bound, env),
    "synthetic-independent-invoice-binding-secret",
  );
  for (const patch of [
    { invoiceSessionId: "payses_other" },
    { invoiceSessionId: undefined },
    { field: "ipn_secret" },
    { version: "gcv_" + "b".repeat(32) },
  ])
    assert.throws(
      () => openCredential(sealed, { ...bound, ...patch }, env),
      /Payment vault unavailable/,
    );
  assert.throws(
    () =>
      sealCredential(
        "synthetic-secret",
        { ...bound, invoiceSessionId: undefined },
        env,
      ),
    /Payment vault unavailable/,
  );
});
