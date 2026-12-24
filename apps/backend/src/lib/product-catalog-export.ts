import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { csvDownload } from "./bulk-import/spreadsheet";

export const CATALOG_EXPORT_MAX_BYTES = 4 * 1024 * 1024;
export const CATALOG_EXPORT_COLUMNS = [
  "product_id",
  "handle",
  "status",
  "title",
  "description",
  "title_en",
  "title_ar",
  "title_tr",
  "description_en",
  "description_ar",
  "description_tr",
  "collection_id",
  "categories",
  "image_urls",
  "variant_id",
  "sku",
  "variant_title",
  "options",
  "manage_inventory",
  "allow_backorder",
  "prices",
  "stock_levels",
] as const;
const text = (value: unknown): string => (value == null ? "" : String(value));
const list = (values: unknown, format: (value: any) => string) => {
  if (!Array.isArray(values)) throw Error("Incomplete catalog relation");
  return values.filter(Boolean).map(format).join("\n");
};
/** Read-only report, NOT an import template or a restorable backup. */
export function catalogCsv(products: any[]) {
  if (products.length > 50) throw Error("Maximum 50 products");
  const rows: unknown[][] = [[...CATALOG_EXPORT_COLUMNS]];
  let variants = 0;
  for (const p of products) {
    if (!Array.isArray(p.variants)) throw Error("Incomplete variants");
    const meta = p.metadata || {};
    // Retain products without variants rather than silently dropping them.
    for (const v of p.variants.length ? p.variants : [null]) {
      if (v && ++variants > 200) throw Error("Maximum 200 variants");
      rows.push([
        p.id,
        p.handle,
        p.status,
        p.title,
        p.description,
        meta.title_en,
        meta.title_ar,
        meta.title_tr,
        meta.description_en,
        meta.description_ar,
        meta.description_tr,
        p.collection_id,
        list(p.categories, (c) => `${c.id}: ${text(c.name)}`),
        list(p.images, (i) => text(i.url)),
        v?.id,
        v?.sku,
        v?.title,
        v
          ? list(v.options, (o) => `${text(o.option?.title)}: ${text(o.value)}`)
          : "",
        v ? String(v.manage_inventory) : "",
        v ? String(v.allow_backorder) : "",
        v
          ? list(
              v.price_set?.prices || [],
              (price) =>
                `${text(price.currency_code).toUpperCase()}: ${text(price.amount)}; price_list=${text(price.price_list_id)}; min=${text(price.min_quantity)}; max=${text(price.max_quantity)}; rules=${JSON.stringify(price.price_rules || [])}`,
            )
          : "",
        v
          ? list(v.inventory_items, (link) =>
              list(
                link.inventory?.location_levels,
                (level) =>
                  `${text(link.inventory_item_id)}; units_per_variant=${text(link.required_quantity)}; location=${text(level.location_id)}; stocked=${text(level.stocked_quantity)}; reserved=${text(level.reserved_quantity)}`,
              ),
            )
          : "",
      ]);
    }
  }
  const content = Buffer.from(csvDownload(rows), "utf8");
  if (content.length > CATALOG_EXPORT_MAX_BYTES)
    throw Error("Export too large");
  return content;
}
export async function exportProductCatalog(scope: MedusaContainer) {
  // Cheap bounded preflight before expanding prices, media and inventory relations.
  const productService = scope.resolve(Modules.PRODUCT);
  const [products, variants] = await Promise.all([
    productService.listProducts({}, { take: 51, select: ["id"] }),
    productService.listProductVariants({}, { take: 201, select: ["id"] }),
  ]);
  if (products.length > 50 || variants.length > 200)
    throw Error("Catalog limit exceeded");
  const query = scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "handle",
      "status",
      "title",
      "description",
      "metadata",
      "collection_id",
      "categories.id",
      "categories.name",
      "images.url",
      "variants.id",
      "variants.sku",
      "variants.title",
      "variants.manage_inventory",
      "variants.allow_backorder",
      "variants.options.value",
      "variants.options.option.title",
      "variants.price_set.prices.amount",
      "variants.price_set.prices.currency_code",
      "variants.price_set.prices.price_list_id",
      "variants.price_set.prices.min_quantity",
      "variants.price_set.prices.max_quantity",
      "variants.price_set.prices.price_rules.*",
      "variants.inventory_items.inventory_item_id",
      "variants.inventory_items.required_quantity",
      "variants.inventory_items.inventory.location_levels.location_id",
      "variants.inventory_items.inventory.location_levels.stocked_quantity",
      "variants.inventory_items.inventory.location_levels.reserved_quantity",
    ],
    pagination: { take: 51, order: { id: "ASC" } },
  });
  return catalogCsv(data);
}
