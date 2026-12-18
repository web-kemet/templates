import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  Modules,
  MedusaError,
  getVariantAvailability,
} from "@medusajs/framework/utils";
import { publicCommerceSettings } from "./commerce-settings";
import { brandRecord, brandRevision } from "./brand-settings";
export async function productReadiness(scope: MedusaContainer, id: string) {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data: products } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "title",
      "description",
      "metadata",
      "thumbnail",
      "status",
      "sales_channels.id",
      "variants.id",
      "variants.title",
      "variants.manage_inventory",
      "variants.allow_backorder",
      "variants.price_set.prices.currency_code",
      "variants.price_set.prices.amount",
      "variants.price_set.prices.price_list_id",
      "variants.price_set.prices.min_quantity",
      "variants.price_set.prices.max_quantity",
      "variants.price_set.prices.price_rules.id",
    ],
    filters: { id },
  });
  const product = products[0];
  if (!product)
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Product not found");
  const { store } = await brandRecord(scope);
  let currency: string | null = null;
  try {
    currency = (await publicCommerceSettings(scope)).currency_code;
  } catch {}
  const channel = store.default_sales_channel_id;
  const variants = (product.variants || []).filter(Boolean);
  const availability =
    channel && variants.length
      ? await getVariantAvailability(query, {
          variant_ids: variants.map((v) => v!.id),
          sales_channel_id: channel,
        })
      : {};
  const variant_checks = variants.map((variant) => {
    const v = variant!;
    const base_price = Boolean(
      currency &&
      v.price_set?.prices?.some(
        (p) =>
          p?.currency_code === currency &&
          !p.price_list_id &&
          Number.isFinite(Number(p.amount)) &&
          Number(p.amount) >= 0 &&
          (!p.min_quantity || p.min_quantity <= 1) &&
          (!p.max_quantity || p.max_quantity >= 1) &&
          !(p as typeof p & { price_rules?: unknown[] }).price_rules?.length,
      ),
    );
    const count = availability[v.id]?.availability ?? null;
    const inventory_mode = !v.manage_inventory
      ? "untracked"
      : v.allow_backorder
        ? "backorder"
        : "tracked";
    return {
      id: v.id,
      title: v.title,
      base_price,
      inventory_mode,
      available_quantity: count,
      stock_available:
        inventory_mode !== "tracked" || (count !== null && count > 0),
    };
  });
  const { data: links } = await query.graph({
    entity: "product_shipping_profile",
    fields: ["shipping_profile_id"],
    filters: { product_id: id },
  });
  const profile_id = links.length === 1 ? links[0].shipping_profile_id : null;
  const fulfillment = scope.resolve(Modules.FULFILLMENT);
  const profiles = await fulfillment.listShippingProfiles({}, { take: 1000 });
  const linkedProfile = profiles.find((p) => p.id === profile_id);
  const options = profile_id
    ? await fulfillment.listShippingOptions(
        { shipping_profile_id: profile_id },
        { relations: ["rules", "provider"], take: 1000 },
      )
    : [];
  const providers = await fulfillment.listFulfillmentProviders(
    {},
    { take: 1000 },
  );
  const visible = options.filter(
    (o) =>
      providers.some((p) => p.id === o.provider_id) &&
      !o.rules?.some((r) => {
        const value =
          typeof r.value === "object" && r.value !== null
            ? r.value.value
            : r.value;
        return (
          (r.attribute === "enabled_in_store" && value === "false") ||
          (r.attribute === "is_return" && value === "true")
        );
      }),
  );
  const checks = [
    { code: "published", pass: product.status === "published" },
    {
      code: "content",
      pass: Boolean(
        product.title?.trim() &&
        product.description?.trim() &&
        (product.metadata?.bulk_import_language !== "tr" ||
          ["title_en", "title_ar"].every(
            (key) =>
              typeof product.metadata?.[key] === "string" &&
              String(product.metadata[key]).trim(),
          )),
      ),
    },
    { code: "image", pass: Boolean(product.thumbnail) },
    {
      code: "channel",
      pass: Boolean(
        channel && product.sales_channels?.some((c) => c?.id === channel),
      ),
    },
    { code: "variants", pass: variant_checks.length > 0 },
    { code: "market", pass: Boolean(currency) },
    {
      code: "purchasable_variant",
      pass: variant_checks.some((v) => v.base_price && v.stock_available),
    },
    { code: "shipping_profile", pass: Boolean(linkedProfile) },
    { code: "delivery_options", pass: visible.length > 0 },
  ];
  return {
    product_id: id,
    currency: currency || null,
    profile_id: linkedProfile?.id || null,
    profiles: profiles.map((p) => ({ id: p.id, name: p.name })),
    checks,
    variant_checks,
    setup_ready: checks.every((c) => c.pass),
    revision: brandRevision({ profile_id: profile_id || null }),
  };
}
