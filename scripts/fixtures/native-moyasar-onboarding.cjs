const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { resolve } = require("node:path");
const { ContainerRegistrationKeys } = require("@medusajs/framework/utils");
exports.default = async ({ container }) => {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  const base = process.env.CHECKOUT_MERCHANT_MODULE_ROOT,
    lib = (n) => require(resolve(base, n));
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  Object.assign(process.env, {
    MERCHANT_TEST_CHECKOUT_ENABLED: "true",
    PAYMENT_CHECKOUT_STAGE: "isolated-staging",
    PAYMENT_INSTALLATION_ID: "onboarding-test",
    PAYMENT_CREDENTIAL_ACTIVE_KEY_ID: "key1",
    PAYMENT_CREDENTIAL_KEYS: JSON.stringify({
      key1: randomBytes(32).toString("base64"),
    }),
    PAYMENT_CHECKOUT_BRIDGE_SECRET: randomBytes(32).toString("hex"),
    PAYMENT_STOREFRONT_ORIGIN: "https://store.example.test",
    MOYASAR_WEBHOOK_URL:
      "https://api.example.test/integrations/moyasar/webhook",
    GATEWAY_SETTINGS_DRAFT_ENABLED: "true",
    GATEWAY_SETTINGS_OWNER_IDS: "user_test",
  });
  const secret = randomBytes(32).toString("hex"),
    drafts = lib("lib/payment-connection/gateway-drafts.js"),
    service = lib("lib/payment-connection/moyasar-onboarding.js");
  const save = async (revision, webhook = secret) =>
    drafts.writeMerchantGatewayDraft(container, "moyasar", "user_test", {
      operation: "save",
      environment: "test",
      revision,
      password: "unused-in-service",
      mfa_code: "",
      credentials: {
        secret_key: "sk_test_syntheticOnboarding",
        publishable_key: "pk_test_syntheticOnboarding",
        webhook_secret: webhook,
      },
    });
  await save(0);
  const req = (body) => ({ scope: container, body, headers: {} });
  const response = () => ({
    statusCode: 200,
    body: null,
    setHeader() {},
    status(s) {
      this.statusCode = s;
      return this;
    },
    json(b) {
      this.body = b;
      return this;
    },
  });
  const route = lib("api/integrations/moyasar/webhook/route.js");
  const body = {
    id: "11111111-1111-4111-8111-111111111111",
    type: "webhook_verification",
    created_at: new Date().toISOString(),
    secret_token: secret,
    data: {
      webhook_id: "22222222-2222-4222-8222-222222222222",
      verification_code: "482913",
    },
  };
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    throw Error("No provider network allowed");
  };
  let res = response();
  await route.POST(req(body), res);
  assert.equal(res.statusCode, 503);
  assert.throws(() =>
    service.moyasarOnboardingInstalled({
      ...process.env,
      MOYASAR_WEBHOOK_ONBOARDING_ENABLED: "yes",
    }),
  );
  assert.throws(() =>
    service.moyasarOnboardingInstalled({
      ...process.env,
      MOYASAR_WEBHOOK_ONBOARDING_ENABLED: "true",
      PAYMENT_CHECKOUT_STAGE: "production",
    }),
  );
  assert.throws(() =>
    service.moyasarOnboardingInstalled({
      ...process.env,
      MOYASAR_WEBHOOK_ONBOARDING_ENABLED: "true",
      MOYASAR_WEBHOOK_URL:
        "https://api.example.test/integrations/moyasar/webhook?code=forbidden",
    }),
  );
  process.env.MOYASAR_WEBHOOK_ONBOARDING_ENABLED = "true";
  for (const invalid of [
    { ...body, live: true },
    { ...body, secret_token: "wrong" },
    { ...body, created_at: new Date(Date.now() - 31 * 60000).toISOString() },
    { ...body, data: { ...body.data, verification_code: 482913 } },
  ]) {
    res = response();
    await route.POST(req(invalid), res);
    assert.equal(res.statusCode, 409);
  }
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      const r = response();
      await route.POST(req(body), r);
      assert.equal(r.statusCode, 202);
    }),
  );
  let rows = await db("moyasar_webhook_challenge");
  assert.equal(rows.length, 1);
  assert.equal(JSON.stringify(rows).includes("482913"), false);
  assert.equal(JSON.stringify(rows).includes(secret), false);
  const originalExpiry = new Date(rows[0].expires_at).getTime();
  const status = await service.readMoyasarOnboarding(container);
  assert.equal(status.state, "code_received");
  assert.equal(JSON.stringify(status).includes("482913"), false);
  assert.equal(
    (await service.revealMoyasarChallenge(container, body.id)).code,
    "482913",
  );
  res = response();
  await route.POST(
    req({ ...body, data: { ...body.data, verification_code: "000000" } }),
    res,
  );
  assert.equal(res.statusCode, 409);
  assert.equal(
    new Date(
      (await db("moyasar_webhook_challenge").first()).expires_at,
    ).getTime(),
    originalExpiry,
  );
  const newer = {
    ...body,
    id: "33333333-3333-4333-8333-333333333333",
    created_at: new Date(Date.now() + 1000).toISOString(),
    data: { ...body.data, verification_code: "123456" },
  };
  await service.receiveMoyasarChallenge(container, newer);
  await assert.rejects(service.revealMoyasarChallenge(container, body.id));
  assert.equal(
    (await service.revealMoyasarChallenge(container, newer.id)).code,
    "123456",
  );
  const admin = lib("api/admin/moyasar-webhook-onboarding/route.js");
  res = response();
  await admin.GET(req(undefined), res);
  assert.equal(res.statusCode, 403);
  assert.equal(JSON.stringify(res.body).includes("123456"), false);
  res = response();
  await admin.POST(
    req({ event_id: newer.id, password: "bad", mfa_code: "" }),
    res,
  );
  assert.equal(res.statusCode, 409);
  // A payment event still cannot use the separate onboarding flag as a monetary/inbox gate.
  res = response();
  await route.POST(req({ ...body, type: "payment_paid" }), res);
  assert.equal(res.statusCode, 503);
  await db("moyasar_webhook_challenge")
    .where({ event_id: newer.id })
    .update({ expires_at: new Date(Date.now() - 1000) });
  assert.equal(
    (await service.readMoyasarOnboarding(container)).state,
    "expired",
  );
  await assert.rejects(service.revealMoyasarChallenge(container, newer.id));
  await save(1, randomBytes(32).toString("hex"));
  assert.equal(
    (await service.readMoyasarOnboarding(container)).state,
    "waiting",
  );
  await assert.rejects(service.revealMoyasarChallenge(container, newer.id));
  await db("moyasar_webhook_challenge").update({
    expires_at: new Date(Date.now() - 2 * 3600000),
  });
  const retained = await db("moyasar_webhook_challenge").first();
  await db("moyasar_webhook_challenge").insert({
    ...retained,
    installation_id: "other-installation",
    expires_at: new Date(Date.now() + 60000),
  });
  await lib("jobs/moyasar-onboarding-retention.js").default(container);
  assert.equal((await db("moyasar_webhook_challenge")).length, 1);
  assert.equal(
    (await db("moyasar_webhook_challenge").first()).installation_id,
    "other-installation",
  );
  for (const table of [
    "payment_webhook_event",
    "payment",
    "capture",
    "refund",
    "order",
    "merchant_payment_selection",
  ])
    assert.equal((await db(table)).length, 0, table);
  assert.equal(calls, 0);
  console.log(
    "PASS: actual native encrypted Moyasar challenge intake, auth refusal, replay/conflict/expiry/rotation, owner refusal, retention; no payment effects or provider calls",
  );
};
