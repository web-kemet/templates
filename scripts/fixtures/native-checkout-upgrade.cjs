const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { resolve } = require("node:path");
const {
  ContainerRegistrationKeys,
  Modules,
} = require("@medusajs/framework/utils");
exports.default = async ({ container }) => {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  const base = process.env.CHECKOUT_MERCHANT_MODULE_ROOT,
    db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const { assessConventionalUpgrade } = require(
    resolve(base, "lib/order-operations/conventional-upgrade.js"),
  );
  const { installConventionalStaging } = require(
    resolve(base, "lib/order-operations/install-conventional-staging.js"),
  );
  const upgrade = require(
    resolve(base, "scripts/upgrade-conventional-checkout-staging.js"),
  ).default;
  assert.equal(
    (await assessConventionalUpgrade(db)).state,
    "eligible_payment_off",
  );
  const customer = await container.resolve(Modules.CUSTOMER).createCustomers({
    email: "kept@example.test",
    first_name: "Kept",
    metadata: { private_preference: "keep-me" },
  });
  await container.resolve(Modules.CART).createCarts({
    currency_code: "usd",
    customer_id: customer.id,
    email: customer.email,
    metadata: { unsaved_checkout_note: "preserve-cart" },
    shipping_address: {
      first_name: "Keep",
      last_name: "Address",
      address_1: "Test street",
      city: "Test",
      country_code: "us",
      postal_code: "10001",
    },
  });
  await container.resolve(Modules.PRODUCT).createProducts({
    title: "Preserved product",
    handle: "preserved-product",
    status: "draft",
    metadata: { merchant_text: "do not rewrite" },
  });
  const stockLocation = await container
    .resolve(Modules.STOCK_LOCATION)
    .createStockLocations({ name: "Preserved single shipping point" });
  const inventory = container.resolve(Modules.INVENTORY);
  const item = await inventory.createInventoryItems({
    sku: "keep-stock",
    requires_shipping: true,
  });
  await inventory.createInventoryLevels({
    inventory_item_id: item.id,
    location_id: stockLocation.id,
    stocked_quantity: 17,
  });
  await container
    .resolve(Modules.STORE)
    .createStores({
      name: "Preserved merchant store",
      metadata: { custom_text: "merchant policy remains intact" },
    });
  const preserved = [
    "cart",
    "cart_address",
    "customer",
    "product",
    "inventory_level",
    "inventory_item",
    "stock_location",
    "store",
  ];
  const snapshot = async () =>
    Object.fromEntries(
      await Promise.all(
        preserved.map(async (t) => [t, await db(t).select("*").orderBy("id")]),
      ),
    );
  const before = await snapshot();
  assert.ok(before.cart.length);
  assert.ok(before.product.length);
  assert.equal(Number(before.inventory_level[0].stocked_quantity), 17);
  assert.ok(before.store.length);
  await assert.rejects(installConventionalStaging(db), /Fresh offline/);
  assert.deepEqual(await snapshot(), before);
  // Existing payment collections (even without capture) block the preservation upgrade.
  await db
    .transaction(async (trx) => {
      await trx("payment_collection").insert({
        id: "paycol_blocked",
        currency_code: "usd",
        amount: 1,
        raw_amount: { value: "1", precision: 20 },
        status: "not_paid",
      });
      assert.equal((await assessConventionalUpgrade(trx)).state, "blocked");
      throw new Error("ROLLBACK_EXPECTED");
    })
    .catch((error) => assert.equal(error.message, "ROLLBACK_EXPECTED"));
  Object.assign(process.env, {
    MERCHANT_TEST_CHECKOUT_ENABLED: "true",
    PAYMENT_CHECKOUT_STAGE: "isolated-staging",
    PAYMENT_INSTALLATION_ID: "upgrade-test",
    PAYMENT_CREDENTIAL_ACTIVE_KEY_ID: "key1",
    PAYMENT_CREDENTIAL_KEYS: JSON.stringify({
      key1: randomBytes(32).toString("base64"),
    }),
    PAYMENT_CHECKOUT_BRIDGE_SECRET: randomBytes(32).toString("hex"),
    PAYMENT_STOREFRONT_ORIGIN: "https://store.example.test",
  });
  await assert.rejects(upgrade({ container }), /Explicit offline/);
  process.env.CHECKOUT_STAGING_UPGRADE_CONFIRM =
    "offline-restorable-backup-preserve-unpaid-carts-native-2.23.2";
  const trigger = await db.raw(
    "select pg_get_triggerdef(oid) definition from pg_trigger where tgname='merchant_return_restock_begin' and not tgisinternal",
  );
  await db.raw(
    "drop trigger merchant_return_restock_begin on merchant_return_restock",
  );
  await assert.rejects(upgrade({ container }), /Active restock guards/);
  assert.deepEqual(await snapshot(), before);
  assert.equal(
    (await assessConventionalUpgrade(db)).state,
    "eligible_payment_off",
  );
  await db.raw(trigger.rows[0].definition);
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    throw Error("No provider calls permitted");
  };
  await upgrade({ container });
  assert.deepEqual(await snapshot(), before);
  assert.equal((await assessConventionalUpgrade(db)).state, "installed");
  await assert.rejects(upgrade({ container }), /no reinstall/);
  assert.deepEqual(await snapshot(), before);
  for (const table of [
    "order",
    "payment",
    "capture",
    "refund",
    "merchant_payment_selection",
    "notification",
  ])
    assert.equal((await db(table)).length, 0, table);
  assert.equal(calls, 0);
  console.log(
    "PASS: payment-off upgrade preserves native customer/cart/address/catalog/store rows, blocks payment history/reinstall, rolls back late failure; no provider requests",
  );
};
