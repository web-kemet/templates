// Disposable physical restore only. Not an operator migration or a real-provider test.
const assert = require("node:assert/strict");
const { readFile, writeFile } = require("node:fs/promises");
const { resolve } = require("node:path");
const { ContainerRegistrationKeys } = require("@medusajs/framework/utils");
const {
  seedPreservedMerchant,
  snapshotPreservedMerchant,
} = require("./native-preserved-merchant.cjs");
exports.default = async ({ container }) => {
  const url = new URL(process.env.DATABASE_URL);
  assert.equal(url.username, "schema_test");
  assert.equal(url.hostname, "127.0.0.1");
  const project = process.env.CHECKOUT_NATIVE_PROBE_DIR;
  const phase = process.env.CHECKOUT_RESTORE_PHASE;
  assert.ok(["seed", "restored", "upgraded", "restarted"].includes(phase));
  const config = JSON.parse(
    await readFile(resolve(project, "restore-private/config.json"), "utf8"),
  );
  Object.assign(process.env, config.env);
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const base = process.env.CHECKOUT_MERCHANT_MODULE_ROOT,
    lib = (p) => require(resolve(base, p));
  const drafts = lib("lib/payment-connection/gateway-drafts.js");
  const assess = lib(
    "lib/order-operations/conventional-upgrade.js",
  ).assessConventionalUpgrade;
  const snapshot = async () => ({
    ...(await snapshotPreservedMerchant(db)),
    drafts: await db("merchant_gateway_draft").orderBy("gateway"),
    versions: await db("merchant_gateway_version").orderBy("id"),
  });
  const expectedPath = resolve(project, "restore-expected.json");
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    throw Error("Provider/mail network forbidden in restore fixture");
  };
  const noEffects = async () => {
    for (const t of [
      "order",
      "payment_collection",
      "payment_session",
      "payment",
      "capture",
      "refund",
      "merchant_payment_selection",
      "merchant_payment_session",
      "notification",
      "gateway_attempt",
    ])
      assert.equal((await db(t)).length, 0, t);
  };
  if (phase === "seed") {
    await seedPreservedMerchant(container);
    await drafts.writeMerchantGatewayDraft(container, "moyasar", "user_test", {
      operation: "save",
      environment: "test",
      revision: 0,
      password: "unused-service-fixture",
      mfa_code: "",
      credentials: config.credentials,
    });
    const before = await snapshot();
    assert.equal(Number(before.inventory_level[0].stocked_quantity), 17);
    assert.ok(before.drafts.length);
    assert.ok(before.versions.length);
    assert.equal(
      JSON.stringify(before.versions).includes(config.credentials.secret_key),
      false,
    );
    await writeFile(expectedPath, JSON.stringify(before), { mode: 0o600 });
    assert.equal((await assess(db)).state, "eligible_payment_off");
  } else {
    assert.deepEqual(
      JSON.parse(JSON.stringify(await snapshot())),
      JSON.parse(await readFile(expectedPath, "utf8")),
    );
    const row = await db("merchant_gateway_draft")
      .where({ gateway: "moyasar", environment: "test" })
      .first();
    assert.deepEqual(
      await drafts.readMerchantGatewayVersion(
        container,
        "moyasar",
        "test",
        row.credential_version_id,
      ),
      config.credentials,
    );
    // Missing namespace/key material must fail rather than silently creating new credentials.
    await assert.rejects(
      drafts.readMerchantGatewayVersion(
        container,
        "moyasar",
        "test",
        row.credential_version_id,
        { ...process.env, PAYMENT_INSTALLATION_ID: "wrong-restored-namespace" },
      ),
    );
    await assert.rejects(
      drafts.readMerchantGatewayVersion(
        container,
        "moyasar",
        "test",
        row.credential_version_id,
        { ...process.env, PAYMENT_CREDENTIAL_KEYS: "{}" },
      ),
    );
    if (phase === "restored") {
      assert.equal((await assess(db)).state, "eligible_payment_off");
      process.env.CHECKOUT_STAGING_UPGRADE_CONFIRM =
        "offline-restorable-backup-preserve-unpaid-carts-native-2.23.2";
      await lib("scripts/upgrade-conventional-checkout-staging.js").default({
        container,
      });
      assert.deepEqual(
        JSON.parse(JSON.stringify(await snapshot())),
        JSON.parse(await readFile(expectedPath, "utf8")),
      );
    }
    assert.equal((await assess(db)).state, "installed");
  }
  await noEffects();
  assert.equal(calls, 0);
  console.log(
    `PASS: restore fixture ${phase}, exact business/draft evidence and no money/stock/email effects during explicit exec`,
  );
};
