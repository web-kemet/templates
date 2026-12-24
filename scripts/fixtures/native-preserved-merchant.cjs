// Shared native fixtures only; no target environment or provider access.
const { Modules } = require("@medusajs/framework/utils");
exports.seedPreservedMerchant = async (container) => {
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
  await container.resolve(Modules.STORE).createStores({
    name: "Preserved merchant store",
    metadata: { custom_text: "merchant policy remains intact" },
  });
};
exports.snapshotPreservedMerchant = async (db) => {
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
  return Object.fromEntries(
    await Promise.all(
      preserved.map(async (table) => [
        table,
        await db(table).select("*").orderBy("id"),
      ]),
    ),
  );
};
