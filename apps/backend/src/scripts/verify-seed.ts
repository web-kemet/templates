import assert from "node:assert/strict"
import type ZatcaModuleService from "../modules/zatca/service"
import type { ExecArgs } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"

/** Read-only checks for a clean development database after seeding twice. */
export default async function verifySeed({ container }: ExecArgs) {
  const products = container.resolve(Modules.PRODUCT)
  const catalog = (await products.listProducts({}, { take: 1000 })).filter(p => p.handle?.startsWith("bubbles-"))
  assert.equal(catalog.length, 12)
  assert.equal(new Set(catalog.map(p => p.handle)).size, 12)
  const variants = await products.listProductVariants({ product_id: catalog.map(p => p.id) }, { take: 100 })
  assert.equal(variants.length, 24)
  assert.equal(new Set(variants.map(v => v.sku)).size, 24)
  for (const product of catalog) {
    assert.equal(product.status, "published")
    assert.ok(product.collection_id)
    assert.ok(product.metadata?.title_en)
  }
  assert.equal((await products.listProductCollections({ handle: ["everyday", "botanical", "citrus"] })).length, 3)
  assert.equal((await container.resolve(Modules.REGION).listRegions()).length, 3)
  assert.equal((await container.resolve(Modules.STOCK_LOCATION).listStockLocations({ name: "bubbles demo warehouse" })).length, 1)
  assert.equal((await container.resolve(Modules.FULFILLMENT).listShippingOptions({ name: "Demo standard shipping" })).length, 1)
  assert.equal((await container.resolve(Modules.API_KEY).listApiKeys({ title: "bubbles development", type: "publishable" })).length, 1)
  assert.equal((await container.resolve(Modules.PROMOTION).listPromotions({ code: "WELCOME10" })).length, 1)
  if (process.env.SA_VAT_ENABLED === "true") {
    const rates = await container.resolve(Modules.TAX).listTaxRates({ code: "SA-VAT-15" })
    assert.equal(rates.length, 1)
    assert.equal(rates[0].rate, 15)
  }
  assert.ok(Array.isArray(await container.resolve<ZatcaModuleService>("zatca").listInvoices()))
  console.log("PASS: seeded catalog, SKU uniqueness, collections, markets, location, shipping, API key, promotion and configured VAT; no serial-seed duplicates.")
}
