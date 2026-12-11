import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules, ProductStatus } from "@medusajs/framework/utils"
import { createApiKeysWorkflow, linkSalesChannelsToApiKeyWorkflow, createInventoryLevelsWorkflow, createShippingOptionsWorkflow, createStockLocationsWorkflow, linkSalesChannelsToStockLocationWorkflow, updateStoresWorkflow, createProductsWorkflow, createRegionsWorkflow, createSalesChannelsWorkflow } from "@medusajs/medusa/core-flows"

/** Serial, development-only seed. Existing handles/stock are preserved.
 * Demo drafts may be published and linked to a collection; never run against merchant data.
 * Concurrent seeding is unsupported. Credentials use the separate opt-in dev:accounts command.
 */
export default async function seed({ container }: ExecArgs) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Demo seeding is disabled in production")
  }
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const products = container.resolve(Modules.PRODUCT)
  const regions = container.resolve(Modules.REGION)
  const channels = container.resolve(Modules.SALES_CHANNEL)

  let [channel] = await channels.listSalesChannels({ name: "bubbles storefront" })
  if (!channel) {
    const { result } = await createSalesChannelsWorkflow(container).run({
      input: { salesChannelsData: [{ name: "bubbles storefront" }] },
    })
    channel = result[0]
  }
  // Proposed development markets, configurable independently of the template vertical.
  for (const market of [
    { name: "Saudi Arabia", currency_code: "sar", countries: ["sa"] },
    { name: "Turkey", currency_code: "try", countries: ["tr"] },
    { name: "United States", currency_code: "usd", countries: ["us"] },
  ]) {
    const existing = await regions.listRegions({ name: market.name })
    if (!existing.length) {
      await createRegionsWorkflow(container).run({
        input: { regions: [{ ...market, payment_providers: ["pp_system_default"] }] },
      })
    }
  }
  const fulfillment = container.resolve(Modules.FULFILLMENT)
  const stock = container.resolve(Modules.STOCK_LOCATION)
  const stores = container.resolve(Modules.STORE)
  const inventory = container.resolve(Modules.INVENTORY)
  const tax = container.resolve(Modules.TAX)
  const promotions = container.resolve(Modules.PROMOTION)
  const apiKeys = container.resolve(Modules.API_KEY)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const [store] = await stores.listStores()
  await updateStoresWorkflow(container).run({ input: {
    selector: { id: store.id }, update: {
      name: "bubbles", default_sales_channel_id: channel.id,
      supported_currencies: [
        { currency_code: "sar", is_default: true },
        { currency_code: "try", is_default: false },
        { currency_code: "usd", is_default: false },
      ],
    },
  } })
  let [key] = await apiKeys.listApiKeys({ title: "bubbles development", type: "publishable" })
  if (!key) {
    const { result } = await createApiKeysWorkflow(container).run({ input: { api_keys: [{ title: "bubbles development", type: "publishable", created_by: "seed" }] } })
    key = result[0]
  }
  await linkSalesChannelsToApiKeyWorkflow(container).run({ input: { id: key.id, add: [channel.id] } })
  let [location] = await stock.listStockLocations({ name: "bubbles demo warehouse" })
  if (!location) {
    const { result } = await createStockLocationsWorkflow(container).run({ input: { locations: [{ name: "bubbles demo warehouse", address: { city: "Riyadh", country_code: "SA", address_1: "Demo warehouse" } }] } })
    location = result[0]
  }
  await updateStoresWorkflow(container).run({ input: { selector: { id: store.id }, update: { default_location_id: location.id } } })
  await linkSalesChannelsToStockLocationWorkflow(container).run({ input: { id: location.id, add: [channel.id] } })
  await link.create({ [Modules.STOCK_LOCATION]: { stock_location_id: location.id }, [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" } })
  let [profile] = await fulfillment.listShippingProfiles({ type: "default" })
  if (!profile) profile = await fulfillment.createShippingProfiles({ name: "Default shipping", type: "default" })
  let [set] = await fulfillment.listFulfillmentSets({ name: "bubbles demo shipping" }, { relations: ["service_zones"] })
  if (!set) set = await fulfillment.createFulfillmentSets({ name: "bubbles demo shipping", type: "shipping", service_zones: [{ name: "Demo markets", geo_zones: ["sa", "tr", "us"].map(country_code => ({ country_code, type: "country" as const })) }] })
  await link.create({ [Modules.STOCK_LOCATION]: { stock_location_id: location.id }, [Modules.FULFILLMENT]: { fulfillment_set_id: set.id } })
  if (!(await fulfillment.listShippingOptions({ name: "Demo standard shipping" })).length) {
    await createShippingOptionsWorkflow(container).run({ input: [{
      name: "Demo standard shipping", price_type: "flat", provider_id: "manual_manual",
      service_zone_id: set.service_zones[0].id, shipping_profile_id: profile.id,
      type: { label: "Standard", description: "Development shipping option; not a delivery promise", code: "demo-standard" },
      prices: [{ currency_code: "sar", amount: 15 }, { currency_code: "try", amount: 100 }, { currency_code: "usd", amount: 5 }],
      rules: [{ attribute: "enabled_in_store", value: "true", operator: "eq" }, { attribute: "is_return", value: "false", operator: "eq" }],
    }] })
  }
  // VAT is opt-in; never silently change existing merchant tax configuration.
  if (process.env.SA_VAT_ENABLED === "true") {
    let [taxRegion] = await tax.listTaxRegions({ country_code: "sa" })
    if (!taxRegion) taxRegion = await tax.createTaxRegions({ country_code: "sa", provider_id: "tp_system" })
    if (!(await tax.listTaxRates({ tax_region_id: taxRegion.id, code: "SA-VAT-15" })).length) {
      await tax.createTaxRates({ tax_region_id: taxRegion.id, name: "Saudi VAT", code: "SA-VAT-15", rate: 15, is_default: true })
    }
  }
  if (!(await promotions.listPromotions({ code: "WELCOME10" })).length) {
    await promotions.createPromotions({ code: "WELCOME10", type: "standard", status: "active", application_method: { type: "percentage", target_type: "order", allocation: "across", value: 10 } })
  }
  const collections: { id: string }[] = []
  for (const [handle, title] of [["everyday", "يومي"], ["botanical", "نباتي"], ["citrus", "حمضيات"]]) {
    let [collection] = await products.listProductCollections({ handle })
    if (!collection) collection = await products.createProductCollections({ handle, title })
    collections.push(collection)
  }
  const scents = [
    ["olive", "Olive", "زيتون"], ["rose", "Rose", "ورد"],
    ["lavender", "Lavender", "لافندر"], ["oat", "Oat", "شوفان"],
    ["coconut", "Coconut", "جوز الهند"], ["lemon", "Lemon", "ليمون"],
    ["mint", "Mint", "نعناع"], ["almond", "Almond", "لوز"],
    ["honey", "Honey", "عسل"], ["cedar", "Cedar", "أرز"],
    ["orange", "Orange", "برتقال"], ["unscented", "Unscented", "بدون عطر"],
  ]
  for (const [index, [handle, en, ar]] of scents.entries()) {
    if ((await products.listProducts({ handle: `bubbles-${handle}` })).length) continue
    await createProductsWorkflow(container).run({
      input: { products: [{
        title: `صابون ${ar}`, handle: `bubbles-${handle}`,
        description: "منتج تجريبي لعلامة bubbles. تُضاف المواصفات والصور النهائية قبل النشر.",
        status: ProductStatus.PUBLISHED,
        collection_id: collections[index % collections.length].id, shipping_profile_id: profile.id,
        metadata: {
          brand: "bubbles", title_en: `${en} soap`,
          description_en: "bubbles demonstration product. Final specifications and media required before publishing.",
          demo: true, media_pending: true,
        },
        options: [{ title: "Weight / الوزن", values: ["100 g", "150 g"] }],
        sales_channels: [{ id: channel.id }],
        variants: [100, 150].map((weight) => ({
          title: `${weight} g`, sku: `BUB-${handle.toUpperCase()}-${weight}`,
          manage_inventory: true, options: { "Weight / الوزن": `${weight} g` },
          prices: [
            { currency_code: "sar", amount: weight === 100 ? 25 : 35 },
            { currency_code: "try", amount: weight === 100 ? 200 : 280 },
            { currency_code: "usd", amount: weight === 100 ? 7 : 10 },
          ],
        })),
      }] },
    })
  }
  // Existing demo drafts from an earlier seed are promoted, without changing merchant content.
  const demoProducts = (await products.listProducts({}, { take: 1000 })).filter(p => p.metadata?.demo === true && p.handle?.startsWith("bubbles-"))
  for (const [index, product] of demoProducts.entries()) {
    if (product.status === ProductStatus.DRAFT) await products.updateProducts(product.id, { status: ProductStatus.PUBLISHED, collection_id: collections[index % collections.length].id })
  }
  const { data: items } = await query.graph({ entity: "inventory_item", fields: ["id", "sku"] })
  for (const item of items.filter(item => item.sku?.startsWith("BUB-"))) {
    if (!(await inventory.listInventoryLevels({ inventory_item_id: item.id, location_id: location.id })).length) {
      await createInventoryLevelsWorkflow(container).run({ input: { inventory_levels: [{ inventory_item_id: item.id, location_id: location.id, stocked_quantity: 100 }] } })
    }
  }
  logger.info("bubbles development catalog, markets, inventory, shipping, promotion and publishable key prepared. Final media and live payments remain disabled.")
}
