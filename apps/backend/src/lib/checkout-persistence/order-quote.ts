import { createHash } from "node:crypto";
import { canonicalCryptoAmount } from "../../integrations/nowpayments/settlement";
import { checkoutFiatMinorUnits } from "./fiat-amount";

type Row = Record<string, unknown>;
type Json = null | boolean | string | number | Json[] | { [key: string]: Json };
function invalid(): never {
  throw Error("Invalid checkout order quote evidence");
}
function row(value: unknown): Row {
  if (!value || typeof value !== "object" || Array.isArray(value)) invalid();
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) invalid();
  return value as Row;
}
/** Bound the entire serialized DTO, including ignored fields, before sorting/normalizing. */
function boundSource(value: unknown): void {
  const pending: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0,
    bytes = 0;
  while (pending.length) {
    const entry = pending.pop()!;
    if (++nodes > 30000 || entry.depth > 20) invalid();
    const v = entry.value;
    if (typeof v === "string") bytes += Buffer.byteLength(v, "utf8");
    else if (v === undefined || v === null || typeof v === "boolean")
      bytes += 8;
    else if (typeof v === "number") {
      if (!Number.isFinite(v)) invalid();
      bytes += 32;
    } else if (Array.isArray(v)) {
      if (v.length > 1000) invalid();
      for (let index = 0; index < v.length; index++) {
        const descriptor = Object.getOwnPropertyDescriptor(v, String(index));
        if (!descriptor || !("value" in descriptor)) invalid();
        pending.push({ value: descriptor.value, depth: entry.depth + 1 });
      }
    } else {
      const object = row(v),
        keys = Object.keys(object);
      if (keys.length > 200) invalid();
      for (const key of keys) {
        bytes += Buffer.byteLength(key, "utf8");
        // Evidence must be inert serialized DTO data, not executable accessors.
        const descriptor = Object.getOwnPropertyDescriptor(object, key);
        if (!descriptor || !("value" in descriptor)) invalid();
        pending.push({ value: descriptor.value, depth: entry.depth + 1 });
      }
    }
    if (bytes > 1048576 || pending.length > 30000) invalid();
  }
}
function text(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string" || value.length > 8192) invalid();
  return value;
}
function flag(value: unknown, fallback: boolean): boolean {
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "boolean") invalid();
  return value;
}
function decimal(value: unknown): string {
  // DTO numbers contain only the precision present in JS. Retain raw decimal evidence
  // as well, and reject any disagreement; never round amounts to make a quote match.
  const normalized = canonicalCryptoAmount(
    typeof value === "number" && Number.isFinite(value) ? String(value) : value,
  );
  return normalized ?? invalid();
}
function amount(r: Row, key: string, nullable = false): string | null {
  const raw = r[`raw_${key}`];
  const value = r[key];
  if (raw === null || raw === undefined) {
    if ((value === undefined || value === null) && nullable) return null;
    return decimal(value);
  }
  const exact = decimal(row(raw).value);
  if (value === undefined || value === null || decimal(value) !== exact)
    invalid();
  return exact;
}
function list(value: unknown, maximum: number): Row[] {
  if (!Array.isArray(value) || value.length > maximum) invalid();
  return value.map(row);
}
function json(value: unknown, depth = 0): Json {
  if (depth > 12) invalid();
  if (value === undefined || value === null) return null;
  if (typeof value === "string") return text(value);
  if (typeof value === "boolean") return value;
  if (typeof value === "number")
    return Number.isFinite(value) ? value : invalid();
  if (Array.isArray(value)) {
    if (value.length > 500) invalid();
    return value.map((v) => json(v, depth + 1));
  }
  const source = row(value),
    result: Record<string, Json> = Object.create(null);
  if (Object.keys(source).length > 200) invalid();
  for (const key of Object.keys(source).sort()) {
    if (["__proto__", "prototype", "constructor"].includes(key)) invalid();
    result[key] = json(source[key], depth + 1);
  }
  return result;
}
function sorted<T>(values: T[]): T[] {
  return values.sort((a, b) => {
    const x = JSON.stringify(a),
      y = JSON.stringify(b);
    return x < y ? -1 : x > y ? 1 : 0;
  });
}
function fields(r: Row, keys: string[]) {
  return Object.fromEntries(keys.map((key) => [key, text(r[key])]));
}
function address(value: unknown) {
  if (value === null) return null;
  const a = row(value);
  return {
    ...fields(a, [
      "first_name",
      "last_name",
      "company",
      "address_1",
      "address_2",
      "city",
      "province",
      "postal_code",
      "country_code",
      "phone",
    ]),
    metadata: json(a.metadata),
  };
}
function taxes(value: unknown) {
  return sorted(
    list(value, 100).map((t) => ({
      ...fields(t, ["description", "tax_rate_id", "code", "provider_id"]),
      rate: amount(t, "rate"),
      metadata: json(t.metadata),
      data: json(t.data),
    })),
  );
}
function adjustments(value: unknown) {
  return sorted(
    list(value, 100).map((a) => ({
      ...fields(a, ["code", "description", "promotion_id", "provider_id"]),
      amount: amount(a, "amount"),
      is_tax_inclusive: flag(a.is_tax_inclusive, false),
    })),
  );
}
/**
 * A versioned semantic comparison of fully-loaded server-side cart/order DTOs.
 * This is NOT authentication, a quote-capture transaction, a provider settlement proof,
 * or permission to dispatch native work. Callers must retain authoritative provenance.
 * Missing relation arrays reject rather than comparing two accidentally unloaded graphs.
 */
export function checkoutOrderQuote(value: unknown) {
  boundSource(value);
  const source = row(value);
  for (const key of [
    "currency_code",
    "email",
    "region_id",
    "customer_id",
    "sales_channel_id",
    "locale",
  ]) {
    if (
      !Object.prototype.hasOwnProperty.call(source, key) ||
      source[key] === undefined
    )
      invalid();
  }
  const currency = text(source.currency_code);
  if (!currency || !/^[a-z]{3}$/.test(currency)) invalid();
  const totals = Object.fromEntries(
    ["total", "subtotal", "tax_total", "discount_total", "shipping_total"].map(
      (key) => [key, amount(source, key)],
    ),
  );
  const minor = checkoutFiatMinorUnits(totals.total, currency);
  if (minor === null || minor === "0") invalid();
  const items = list(source.items, 200);
  if (!items.length) invalid();
  const quote = {
    version: "cart-order-quote-v1" as const,
    header: fields(source, [
      "currency_code",
      "email",
      "region_id",
      "customer_id",
      "sales_channel_id",
      "locale",
    ]),
    totals,
    shipping_address: address(source.shipping_address),
    billing_address: address(source.billing_address),
    items: sorted(
      items.map((i) => {
        const quantity = amount(i, "quantity");
        if (
          !quantity ||
          !/^[1-9][0-9]*$/.test(quantity) ||
          BigInt(quantity) > BigInt(Number.MAX_SAFE_INTEGER)
        )
          invalid();
        if (!text(i.title)) invalid();
        return {
          ...fields(i, [
            "title",
            "subtitle",
            "thumbnail",
            "product_id",
            "product_title",
            "product_description",
            "product_subtitle",
            "product_type",
            "product_type_id",
            "product_collection",
            "product_handle",
            "variant_id",
            "variant_sku",
            "variant_barcode",
            "variant_title",
          ]),
          quantity,
          unit_price: amount(i, "unit_price"),
          compare_at_unit_price: amount(i, "compare_at_unit_price", true),
          is_tax_inclusive: flag(i.is_tax_inclusive, false),
          is_discountable: flag(i.is_discountable, true),
          is_custom_price: flag(i.is_custom_price, false),
          is_giftcard: flag(i.is_giftcard, false),
          requires_shipping: flag(i.requires_shipping, true),
          variant_option_values: json(i.variant_option_values),
          metadata: json(i.metadata),
          tax_lines: taxes(i.tax_lines),
          adjustments: adjustments(i.adjustments),
        };
      }),
    ),
    shipping_methods: sorted(
      list(source.shipping_methods, 20).map((s) => ({
        ...fields(s, ["name", "shipping_option_id"]),
        description: json(s.description),
        amount: amount(s, "amount"),
        is_tax_inclusive: flag(s.is_tax_inclusive, false),
        metadata: json(s.metadata),
        data: json(s.data),
        tax_lines: taxes(s.tax_lines),
        adjustments: adjustments(s.adjustments),
      })),
    ),
    credit_lines: sorted(
      list(source.credit_lines, 100).map((c) => ({
        ...fields(c, ["reference", "reference_id"]),
        amount: amount(c, "amount"),
        metadata: json(c.metadata),
      })),
    ),
  };
  if (Buffer.byteLength(JSON.stringify(quote), "utf8") > 524288) invalid();
  return quote;
}
export function checkoutOrderQuoteHash(value: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify(checkoutOrderQuote(value)))
    .digest("hex");
}
export function assertCheckoutOrderQuoteMatches(
  frozenCart: unknown,
  order: unknown,
): void {
  if (checkoutOrderQuoteHash(frozenCart) !== checkoutOrderQuoteHash(order))
    throw Error("Checkout order quote mismatch");
}
