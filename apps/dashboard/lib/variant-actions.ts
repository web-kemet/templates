"use server";
import { merchantLocale } from "@bubbles/locale/merchant";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  admin,
  defaultCurrency,
  priceCurrencies,
  getProduct,
  requireMerchant,
  stockLocations,
  validProductId,
} from "./medusa-admin";
import {
  shortText,
  skuInput,
  stockInput,
  initialPrice,
  simplePrices,
} from "./merchant-validation";
function context(form: FormData) {
  return {
    locale: merchantLocale(form.get("locale")),
    id: String(form.get("product") || ""),
  };
}
function done(locale: string, id: string, result: string) {
  revalidatePath(`/${locale}`, "layout");
  redirect(
    `/${locale}/products${validProductId(id) ? `/${id}` : ""}?${result}#variants`,
  );
}
export async function editVariant(form: FormData) {
  const { locale, id } = context(form);
  await requireMerchant(locale);
  let failed = false;
  try {
    const product = await getProduct(id);
    const variant = product.variants.find((v) => v.id === form.get("variant"));
    if (!variant || form.get("confirm") !== "yes")
      throw new Error("Invalid variant");
    const title = shortText(form, "title"),
      sku = skuInput(form);
    // Submit every existing simple currency price by ID, so other currencies are not removed.
    let prices;
    if (form.get("initialize_price") === "yes") {
      if (product.status !== "draft" || (variant.prices || []).length)
        throw new Error("Initial price already set or product published");
      const currency = await defaultCurrency(form);
      prices = [
        { currency_code: currency, amount: initialPrice(form, currency) },
      ];
    }
    if (form.get("edit_prices") === "yes") {
      if (!simplePrices(variant.prices || []))
        throw new Error("Complex pricing unsupported");
      prices = variant.prices!.map((p) => {
        const valueForm = new FormData();
        valueForm.set("price", String(form.get(`price_${p.id}`) || ""));
        return {
          id: p.id,
          currency_code: p.currency_code,
          amount: initialPrice(valueForm, p.currency_code),
        };
      });
      // Reject edits from a stale pricing form before overwriting newer values.
      for (const p of variant.prices!)
        if (String(p.amount) !== String(form.get(`expected_${p.id}`)))
          throw new Error("Price changed");
    }
    if (form.get("add_currency_price") === "yes") {
      await defaultCurrency(form);
      const currency = String(form.get("new_currency") || "");
      if (!(await priceCurrencies()).includes(currency))
        throw new Error("Unsupported market currency");
      if (
        product.status !== "draft" ||
        !simplePrices(variant.prices || []) ||
        variant.prices?.some((p) => p.currency_code === currency)
      )
        throw new Error("Currency price cannot be added");
      const valueForm = new FormData();
      valueForm.set("price", String(form.get("new_currency_price") || ""));
      prices = [
        ...(prices || variant.prices || []),
        { currency_code: currency, amount: initialPrice(valueForm, currency) },
      ];
    }
    await admin(`/products/${product.id}/variants/${variant.id}`, {
      title,
      sku,
      ...(prices ? { prices } : {}),
    });
  } catch {
    failed = true;
  }
  done(locale, id, failed ? "error=variant" : "saved=variant");
}
export async function addOptionValue(form: FormData) {
  const { locale, id } = context(form);
  await requireMerchant(locale);
  let failed = false;
  try {
    const product = await getProduct(id);
    if (product.status !== "draft") throw new Error("Unpublish first");
    const option = product.options.find((o) => o.id === form.get("option"));
    const value = shortText(form, "value");
    if (!option || option.values.some((v) => v.value === value))
      throw new Error("Invalid option value");
    await admin(`/products/${product.id}/options/batch`, {
      update: [{ product_option_id: option.id, add: [{ value }] }],
    });
  } catch {
    failed = true;
  }
  done(locale, id, failed ? "error=option" : "saved=option");
}
export async function createVariant(form: FormData) {
  const { locale, id } = context(form);
  await requireMerchant(locale);
  let failed = false;
  try {
    const product = await getProduct(id);
    if (product.status !== "draft" || !product.options.length)
      throw new Error("Draft with options required");
    const currency = await defaultCurrency(form);
    const title = shortText(form, "title"),
      sku = skuInput(form),
      price = initialPrice(form, currency);
    const options: Record<string, string> = {};
    for (const option of product.options) {
      const value = String(form.get(`option_${option.id}`) || "");
      if (
        !option.values.some((v) => v.value === value) ||
        options[option.title] !== undefined
      )
        throw new Error("Invalid option");
      options[option.title] = value;
    }
    if (
      product.variants.some((v) =>
        product.options.every((o) =>
          v.options?.some(
            (vo) => vo.option_id === o.id && vo.value === options[o.title],
          ),
        ),
      )
    )
      throw new Error("Duplicate combination");
    await admin(`/products/${product.id}/variants`, {
      title,
      sku,
      options,
      manage_inventory: true,
      allow_backorder: false,
      prices: [{ currency_code: currency, amount: price }],
    });
  } catch {
    failed = true;
  }
  done(locale, id, failed ? "error=variant" : "saved=variant");
}
export async function removeVariant(form: FormData) {
  const { locale, id } = context(form);
  await requireMerchant(locale);
  let failed = false;
  try {
    const product = await getProduct(id);
    const variant = product.variants.find((v) => v.id === form.get("variant"));
    if (
      product.status !== "draft" ||
      product.variants.length < 2 ||
      !variant ||
      variant.inventory_items?.some((i) =>
        i.inventory?.location_levels.some((l) => l.reserved_quantity > 0),
      ) ||
      String(form.get("confirm_sku")) !== (variant.sku || variant.id)
    )
      throw new Error("Deletion not confirmed");
    await admin(
      `/products/${product.id}/variants/${variant.id}`,
      undefined,
      "DELETE",
    );
  } catch {
    failed = true;
  }
  done(locale, id, failed ? "error=variant" : "saved=variant");
}
export async function setVariantStock(form: FormData) {
  const { locale, id } = context(form);
  await requireMerchant(locale);
  let failed = false;
  try {
    const product = await getProduct(id);
    const variant = product.variants.find((v) => v.id === form.get("variant"));
    const item = variant?.inventory_items?.[0];
    if (
      !variant?.manage_inventory ||
      variant.inventory_items?.length !== 1 ||
      item?.required_quantity !== 1 ||
      form.get("confirm") !== "yes"
    )
      throw new Error("Simple managed variant required");
    const location = String(form.get("location") || "");
    if (!(await stockLocations()).some((l) => l.id === location))
      throw new Error("Unknown location");
    // Derive the inventory item from the product/variant, never from a posted inventory ID.
    const fresh = (
      await admin<{
        inventory_item: {
          location_levels: import("./medusa-admin").InventoryLevel[];
        };
      }>(`/inventory-items/${item.inventory_item_id}`)
    ).inventory_item;
    const level = fresh.location_levels.find((l) => l.location_id === location);
    const quantity = stockInput(form);
    if (
      String(form.get("expected")) !== (level?.updated_at || "none") ||
      String(form.get("expected_stock")) !==
        String(level?.stocked_quantity || 0) ||
      String(form.get("expected_reserved")) !==
        String(level?.reserved_quantity || 0)
    )
      throw new Error("Stock changed, reload");
    if (quantity < (level?.reserved_quantity || 0))
      throw new Error("Cannot reduce below reservations");
    if (level)
      await admin(
        `/inventory-items/${item.inventory_item_id}/location-levels/${location}`,
        { stocked_quantity: quantity },
      );
    else
      await admin(
        `/inventory-items/${item.inventory_item_id}/location-levels`,
        { location_id: location, stocked_quantity: quantity },
      );
  } catch {
    failed = true;
  }
  done(locale, id, failed ? "error=stock" : "saved=stock");
}
