const test = require("node:test");
const assert = require("node:assert/strict");
const {
  fiscalOnboardingCommand: parse,
} = require("../apps/backend/.medusa/server/src/lib/fiscal/merchant-onboarding.js");
const {
  GET,
  POST,
} = require("../apps/backend/.medusa/server/src/api/admin/saudi-fiscal-onboarding/route.js");
const identity = {
  common_name: "Device",
  organization: "Business",
  organizational_unit: "Branch",
  serial_number: "1-Store|2-Online|3-Device1",
  vat_number: "300000000000003",
  invoice_type: "1100",
  registered_address: "Riyadh",
  business_category: "Retail",
};
const auth = { password: "synthetic-only-password", mfa_code: "" };
const prepare = {
  ...auth,
  operation: "prepare",
  key: "a".repeat(32),
  identity,
  confirmation: "prepare_simulation_identity",
};
const enroll = {
  ...auth,
  operation: "enroll",
  version: "zic_" + "b".repeat(32),
  otp: "123456",
  confirmation: "enroll_simulation_only",
};
const retire = {
  ...auth,
  operation: "retire",
  version: enroll.version,
  confirmation: "retire_simulation_identity",
};
test("fiscal setup commands are explicit simulation-only operations with bounded owner stepup inputs", () => {
  for (const command of [prepare, enroll, retire]) {
    assert.equal(parse(command).operation, command.operation);
    for (const patch of [
      { environment: "production" },
      { installation: "another-merchant" },
      { actor_id: "user_other" },
      { password: "" },
      { password: "a".repeat(129) },
      { mfa_code: "not-totp" },
      { confirmation: "yes" },
      { operation: "issue_invoice" },
      { private_key: "supplied-secret" },
      { fetch: "https://attacker.test" },
    ])
      assert.throws(() => parse({ ...command, ...patch }));
  }
  for (const patch of [
    { key: "g".repeat(32) },
    { key: [] },
    { identity: { ...identity, unknown: "extra" } },
    { identity: { ...identity, vat_number: "123" } },
    { identity: { ...identity, serial_number: "unstructured" } },
  ])
    assert.throws(() => parse({ ...prepare, ...patch }));
  for (const otp of ["12345", "1234567", 123456, ["123456"], "１２３４５６"])
    assert.throws(() => parse({ ...enroll, otp }));
  assert.throws(() => parse({ ...retire, otp: "123456" }));
});
test("fiscal setup routes refuse cookie-only, anonymous and malformed writes before resolving persistence or using network", async () => {
  const old = process.env.SAUDI_FISCAL_SETTINGS_ENABLED;
  process.env.SAUDI_FISCAL_SETTINGS_ENABLED = "false";
  try {
    for (const handler of [GET, POST]) {
      let code = 200,
        payload;
      const response = {
        setHeader: (name, value) => assert.equal(value, "private, no-store"),
        status(n) {
          code = n;
          return this;
        },
        json(body) {
          payload = body;
          return this;
        },
      };
      await handler(
        {
          headers: { "content-type": "application/json" },
          query: {},
          body: prepare,
          scope: {
            resolve() {
              assert.fail("Unauthenticated request must not resolve a service");
            },
          },
        },
        response,
      );
      assert.equal(code, handler === GET ? 403 : 409);
      assert.equal(typeof payload.code, "string");
      assert.ok(!JSON.stringify(payload).includes(auth.password));
    }
  } finally {
    if (old === undefined) delete process.env.SAUDI_FISCAL_SETTINGS_ENABLED;
    else process.env.SAUDI_FISCAL_SETTINGS_ENABLED = old;
  }
});
