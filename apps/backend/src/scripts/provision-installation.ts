import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import {
  createStockLocationsWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows";

/** Operator-only, offline fresh-install provisioning; never demo seeding or an upgrade. */
export default async function provisionInstallation({ container }: ExecArgs) {
  const name = (process.env.PROVISION_STORE_NAME || "").trim();
  const currency = process.env.PROVISION_CURRENCY || "";
  if (
    process.env.PROVISION_CONFIRM !== "empty-installation" ||
    !name || name.length > 100 || /[\x00-\x1f<>]/.test(name) ||
    !/^[a-z]{3}$/.test(currency)
  ) throw Error("Supply PROVISION_CONFIRM=empty-installation, PROVISION_STORE_NAME and lowercase PROVISION_CURRENCY");

  const db = container.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  // Separate cooperating installers cannot provision concurrently. Workflows use their
  // own transactions; this lock is NOT a claim of all-or-nothing provisioning.
  await db.transaction(async (lock) => {
    const result = await lock.raw("select pg_try_advisory_xact_lock(741832901) as acquired");
    if (result.rows[0]?.acquired !== true) throw Error("Another installer is running");
    const stores = container.resolve(Modules.STORE);
    const channels = container.resolve(Modules.SALES_CHANNEL);
    const locations = container.resolve(Modules.STOCK_LOCATION);
    const keys = container.resolve(Modules.API_KEY);
    const [storeRows, channelRows, locationRows, keyRows, products, orders, users, customers, regions, currencies] = await Promise.all([
      stores.listStores({}, { take: 2, relations: ["supported_currencies"] }),
      channels.listSalesChannels({}, { take: 2, withDeleted: true }),
      locations.listStockLocations({}, { take: 1, withDeleted: true }),
      keys.listApiKeys({}, { take: 2, withDeleted: true }),
      container.resolve(Modules.PRODUCT).listProducts({}, { take: 1, withDeleted: true }),
      container.resolve(Modules.ORDER).listOrders({}, { take: 1, withDeleted: true }),
      container.resolve(Modules.USER).listUsers({}, { take: 1, withDeleted: true }),
      container.resolve(Modules.CUSTOMER).listCustomers({}, { take: 1, withDeleted: true }),
      container.resolve(Modules.REGION).listRegions({}, { take: 1, withDeleted: true }),
      container.resolve(Modules.CURRENCY).listCurrencies({ code: [currency] }, { take: 1 }),
    ]);
    // Medusa 2.23.2 creates a default store/channel/publishable key while loading
    // `exec`. Accept only that untouched baseline, never arbitrary existing stores.
    if (
      storeRows.length !== 1 || channelRows.length !== 1 || keyRows.length !== 1 ||
      locationRows.length || products.length || orders.length || users.length ||
      customers.length || regions.length || storeRows[0].default_location_id ||
      storeRows[0].default_sales_channel_id !== channelRows[0].id ||
      channelRows[0].name !== "Default Sales Channel" ||
      channelRows[0].description !== "Created by Medusa" || (channelRows[0] as unknown as { deleted_at?: Date }).deleted_at ||
      keyRows[0].type !== "publishable" || keyRows[0].title !== "Default Publishable API Key" ||
      keyRows[0].deleted_at || keyRows[0].revoked_at ||
      storeRows[0].supported_currencies?.length !== 1 ||
      storeRows[0].supported_currencies[0].currency_code !== "eur"
    ) throw Error("Refusing non-empty, previously provisioned or partially provisioned installation; no provisioning writes made");
    if (!currencies.length) throw Error("Unsupported currency; no provisioning writes made");
    const channel = channelRows[0], key = keyRows[0];
    const { result: [location] } = await createStockLocationsWorkflow(container).run({
      input: { locations: [{ name: "Shipping point" }] },
    });
    await linkSalesChannelsToStockLocationWorkflow(container).run({
      input: { id: location.id, add: [channel.id] },
    });
    await updateStoresWorkflow(container).run({
      input: {
        selector: { id: storeRows[0].id },
        update: {
          name,
          default_sales_channel_id: channel.id,
          default_location_id: location.id,
          supported_currencies: [{ currency_code: currency, is_default: true }],
        },
      },
    });
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
    logger.info("Empty installation provisioned. No accounts, products, markets, tax rates, shipping prices or payment providers were created; the native default channel and Store API key were reused.");
    // Store publishable key only: never an admin/gateway credential. Operator copies
    // this into deployment configuration, and still treats deployment output privately.
    logger.info(`MEDUSA_PUBLISHABLE_KEY=${key.token}`);
  });
}
