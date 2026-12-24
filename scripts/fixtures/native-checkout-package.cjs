// Actual migrated native schema. No existing .env, host, merchant data or provider I/O.
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { resolve } = require("node:path");
const { ContainerRegistrationKeys } = require("@medusajs/framework/utils");
exports.default = async ({ container }) => {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const base = process.env.CHECKOUT_MERCHANT_MODULE_ROOT;
  const verify = require(
    resolve(base, "lib/order-operations/verify-conventional-staging.js"),
  ).verifyConventionalStaging;
  const install = require(
    resolve(base, "scripts/install-conventional-checkout-staging.js"),
  ).default;
  let network = 0;
  globalThis.fetch = async () => {
    network++;
    throw Error("Provider network forbidden");
  };
  await assert.rejects(install({ container }), /Explicit fresh/);
  await assert.rejects(verify(db), /installation incomplete/);
  Object.assign(process.env, {
    MERCHANT_TEST_CHECKOUT_ENABLED: "true",
    PAYMENT_CHECKOUT_STAGE: "isolated-staging",
    CHECKOUT_STAGING_INSTALL_CONFIRM:
      "fresh-offline-conventional-staging-native-2.23.2",
    PAYMENT_INSTALLATION_ID: "disposable-package",
    PAYMENT_CREDENTIAL_ACTIVE_KEY_ID: "k1",
    PAYMENT_CREDENTIAL_KEYS: JSON.stringify({
      k1: randomBytes(32).toString("base64"),
    }),
    PAYMENT_STOREFRONT_ORIGIN: "https://store.example.test",
    PAYMENT_CHECKOUT_BRIDGE_SECRET: randomBytes(32).toString("hex"),
  });
  const before = await db.raw(
    "select pg_get_functiondef(to_regprocedure('gateway_oq_order(text)')) definition",
  );
  const trigger = await db.raw(
    "select pg_get_triggerdef(oid) definition,tgname,tgrelid::regclass::text tab from pg_trigger where not tgisinternal and tgname='merchant_return_restock_begin'",
  );
  assert.equal(trigger.rows.length, 1);
  await db.raw(`drop trigger ?? on ??`, [
    trigger.rows[0].tgname,
    trigger.rows[0].tab,
  ]);
  await assert.rejects(
    install({ container }),
    /Active restock guards required/,
  );
  assert.deepEqual(
    (
      await db.raw(
        "select pg_get_functiondef(to_regprocedure('gateway_oq_order(text)')) definition",
      )
    ).rows,
    before.rows,
    "late failure rolls back all composed guard definitions",
  );
  assert.equal((await db("merchant_shipping_install")).length, 0);
  await db.raw(trigger.rows[0].definition);
  const outcomes = await Promise.allSettled([
    install({ container }),
    install({ container }),
  ]);
  assert.equal(outcomes.filter((o) => o.status === "fulfilled").length, 1);
  assert.equal(outcomes.filter((o) => o.status === "rejected").length, 1);
  for (const table of [
    "merchant_shipping_install",
    "merchant_partial_refund_install",
    "merchant_regional_partial_refund_install",
    "merchant_return_restock_install",
  ])
    assert.equal((await db(table)).length, 1, table);
  for (const table of [
    "cart",
    "order",
    "payment",
    "capture",
    "refund",
    "merchant_payment_selection",
    "merchant_order_dispatch",
    "merchant_partial_refund",
    "notification",
  ])
    assert.equal((await db(table)).length, 0, table);
  await verify(db);
  await db.raw(
    "alter table gateway_checkout_owner disable trigger gateway_checkout_owner_capture",
  );
  await assert.rejects(verify(db), /missing or disabled/);
  await db.raw(
    "alter table gateway_checkout_owner enable trigger gateway_checkout_owner_capture",
  );
  await verify(db);
  const snapshot = await db.raw(
    "select tgname,tgrelid::regclass::text tab,pg_get_triggerdef(oid) definition from pg_trigger where not tgisinternal order by tgname,tab",
  );
  await assert.rejects(install({ container }), /Fresh offline staging/);
  assert.deepEqual(
    (
      await db.raw(
        "select tgname,tgrelid::regclass::text tab,pg_get_triggerdef(oid) definition from pg_trigger where not tgisinternal order by tgname,tab",
      )
    ).rows,
    snapshot.rows,
  );
  assert.equal(network, 0);
  console.log(
    "PASS: native conventional staging installer, late-failure rollback, concurrent/repeat refusal, no business rows or provider requests",
  );
};
