const test = require("node:test");
const assert = require("node:assert/strict");
const {
  gatewayDraftIdentity,
  merchantGatewayCommand,
  validateMerchantCredentials,
} = require("../apps/backend/.medusa/server/src/lib/payment-connection/gateway-drafts.js");
const valid = {
  secret_key: "sk_test_syntheticOnly",
  publishable_key: "pk_test_syntheticOnly",
  webhook_secret: "whsec_syntheticOnly",
};
const body = {
  operation: "save",
  environment: "test",
  revision: 0,
  credentials: valid,
  password: "syntheticPassword",
  mfa_code: "",
};
test("gateway identity rejects unknown/prototype names and mode coercion", () => {
  for (const gateway of [
    "nowpayments",
    "__proto__",
    "constructor",
    "stripe/../../",
    null,
    {},
  ])
    assert.throws(() => gatewayDraftIdentity(gateway, "test"));
  for (const mode of ["sandbox", ["test"], null, {}, "LIVE"])
    assert.throws(() => gatewayDraftIdentity("stripe", mode));
  assert.deepEqual(gatewayDraftIdentity("stripe", "test"), {
    gateway: "stripe",
    environment: "test",
  });
});
test("gateway draft commands reject extra actions, leaked auth fields and unsafe revisions", () => {
  assert.equal(merchantGatewayCommand(body).revision, 0);
  for (const patch of [
    { operation: "enable" },
    { revision: -1 },
    { revision: 2147483647 },
    { revision: "0" },
    { environment: ["test"] },
    { mfa_code: "no" },
    { password: "" },
    { amount: 1 },
    { actor_id: "user_owner" },
  ])
    assert.throws(() => merchantGatewayCommand({ ...body, ...patch }));
  assert.throws(() =>
    merchantGatewayCommand({ ...body, operation: "disable" }),
  );
  assert.equal(
    merchantGatewayCommand({
      operation: "disable",
      environment: "test",
      revision: 1,
      confirmation: "disable_draft",
      password: "synthetic",
      mfa_code: "",
    }).operation,
    "disable",
  );
});
test("gateway credentials require exact fields, matching modes and independent nonblank values", () => {
  assert.deepEqual(validateMerchantCredentials("stripe", "test", valid), valid);
  for (const raw of [
    { ...valid, secret_key: "sk_live_syntheticOnly" },
    { ...valid, publishable_key: "pk_live_syntheticOnly" },
    { ...valid, webhook_secret: "invalid" },
    { ...valid, unexpected: "secret" },
    { ...valid, secret_key: " a secret " },
    [],
    null,
  ])
    assert.throws(() => validateMerchantCredentials("stripe", "test", raw));
  assert.throws(() =>
    validateMerchantCredentials("iyzico", "test", {
      api_key: "same-value-only",
      secret_key: "same-value-only",
    }),
  );
  assert.deepEqual(
    validateMerchantCredentials("iyzico", "live", {
      api_key: "synthetic-api",
      secret_key: "synthetic-secret",
    }),
    { api_key: "synthetic-api", secret_key: "synthetic-secret" },
  );
  assert.deepEqual(
    validateMerchantCredentials("moyasar", "test", {
      ...valid,
      webhook_secret: "independent-webhook-token",
    }),
    { ...valid, webhook_secret: "independent-webhook-token" },
  );
});
test("new gateway HTTP routes fail closed without owner setup and never return request secrets", async () => {
  const {
    GET,
    POST,
  } = require("../apps/backend/.medusa/server/src/api/admin/payment-gateways/[gateway]/route.js");
  const saved = process.env.GATEWAY_SETTINGS_DRAFT_ENABLED;
  process.env.GATEWAY_SETTINGS_DRAFT_ENABLED = "false";
  try {
    for (const handler of [GET, POST]) {
      const res = {
        code: 200,
        headers: {},
        setHeader(k, v) {
          this.headers[k] = v;
        },
        status(code) {
          this.code = code;
          return this;
        },
        json(body) {
          this.body = body;
          return this;
        },
      };
      await handler(
        {
          headers: {},
          query: {},
          params: { gateway: "stripe" },
          body,
          scope: {
            resolve() {
              throw Error("No dependencies should resolve");
            },
          },
        },
        res,
      );
      assert.ok([403, 409].includes(res.code));
      assert.equal(res.headers["Cache-Control"], "private, no-store");
      assert.ok(!JSON.stringify(res.body).includes("synthetic"));
    }
  } finally {
    if (saved === undefined) delete process.env.GATEWAY_SETTINGS_DRAFT_ENABLED;
    else process.env.GATEWAY_SETTINGS_DRAFT_ENABLED = saved;
  }
});
