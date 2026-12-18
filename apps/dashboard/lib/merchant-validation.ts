export function productInput(form: FormData) {
  const text = (name: string, max: number, required = false) => {
    const value = String(form.get(name) || "").trim();
    if (value.length > max || (required && !value))
      throw new Error("Invalid product field");
    return value;
  };
  const title_ar = text("title_ar", 200, true),
    title_en = text("title_en", 200, true),
    handle = text("handle", 150, true);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(handle))
    throw new Error("Invalid handle");
  return {
    title: title_ar,
    handle,
    description: text("description_ar", 5000),
    metadata: {
      title_ar,
      title_en,
      description_ar: text("description_ar", 5000),
      description_en: text("description_en", 5000),
    },
  };
}
export function currencyDigits(currency = "sar") {
  return (
    new Intl.NumberFormat("en", {
      style: "currency",
      currency: currency.toUpperCase(),
    }).resolvedOptions().maximumFractionDigits ?? 2
  );
}
export function currencyStep(currency: string) {
  return 10 ** -currencyDigits(currency);
}
export function initialPrice(form: FormData, currency = "sar") {
  const raw = String(form.get("price") || "").trim();
  const digits = currencyDigits(currency);
  if (
    !new RegExp(`^\\d+${digits ? `(?:\\.\\d{1,${digits}})?` : ""}$`).test(raw)
  )
    throw new Error("Invalid price");
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > 1000000)
    throw new Error("Invalid price");
  return value;
}
export function shortText(form: FormData, name: string, max = 100) {
  const value = String(form.get(name) || "").trim();
  if (!value || value.length > max) throw new Error("Invalid field");
  return value;
}
export function skuInput(form: FormData) {
  const sku = shortText(form, "sku").normalize("NFC");
  if (!/^[a-zA-Z0-9ÇĞİÖŞÜçğıöşü_-]+$/u.test(sku))
    throw new Error("Invalid SKU");
  return sku;
}
export function stockInput(form: FormData) {
  const raw = String(form.get("quantity") || "");
  if (!/^\d+$/.test(raw)) throw new Error("Invalid stock");
  const quantity = Number(raw);
  if (!Number.isSafeInteger(quantity) || quantity > 1000000)
    throw new Error("Invalid stock");
  return quantity;
}
export function simplePrices(
  prices: {
    currency_code: string;
    min_quantity?: number | null;
    max_quantity?: number | null;
    rules?: Record<string, string>;
  }[],
) {
  return (
    prices.length > 0 &&
    new Set(prices.map((p) => p.currency_code)).size === prices.length &&
    prices.every(
      (p) =>
        p.min_quantity == null &&
        p.max_quantity == null &&
        !Object.keys(p.rules || {}).length,
    )
  );
}

/** Imported Turkish source is not an English/Arabic translation. */
export function needsStorefrontTranslations(
  metadata?: Record<string, unknown> | null,
) {
  return (
    metadata?.bulk_import_language === "tr" &&
    !["title_en", "title_ar"].every(
      (key) =>
        typeof metadata[key] === "string" && String(metadata[key]).trim(),
    )
  );
}
