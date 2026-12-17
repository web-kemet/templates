import { canonicalCryptoAmount } from "../../integrations/nowpayments/settlement";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import {
  decorateCartTotals,
  createRawPropertiesFromBigNumber,
} from "@medusajs/framework/utils";
import { checkoutOrderQuote, checkoutOrderQuoteHash } from "./order-quote";

const tables = [
  "cart",
  "cart_address",
  "cart_line_item",
  "cart_line_item_tax_line",
  "cart_line_item_adjustment",
  "cart_shipping_method",
  "cart_shipping_method_tax_line",
  "cart_shipping_method_adjustment",
  "credit_line",
] as const;
function unavailable(): never {
  throw Error("Native cart evidence unavailable");
}
/**
 * Internal transaction capture groundwork. Locks native financial tables in SHARE mode
 * so even noncooperating child INSERTs cannot race capture. This deliberately global
 * lock is conservative and NOT production performance/deadlock-policy acceptance.
 *
 * No cart ownership authentication, catalog readiness, stock reservation, permanent freeze,
 * native-payment fencing or order dispatch. Locks expire at caller commit. The future
 * coordinator must install/retain durable guards before releasing this transaction.
 * Caller must acquire preceding admission locks in accepted order and set lock_timeout;
 * no native service/network call or writes may be performed while these locks are held.
 */
export async function captureNativeCartQuote(
  trx: Knex.Transaction,
  cartId: string,
) {
  if (trx?.isTransaction !== true || !/^cart_[A-Za-z0-9]+$/.test(cartId))
    unavailable();
  const isolation = await trx.raw(
    "select current_setting('transaction_isolation') as isolation",
  );
  if (isolation.rows[0]?.isolation !== "read committed") unavailable();
  await trx.raw(
    `lock table ${tables.map((t) => `"${t}"`).join(",")} in share mode`,
  );
  const cart = await trx("cart")
    .where({ id: cartId })
    .whereNull("deleted_at")
    .first();
  if (!cart || cart.completed_at) unavailable();
  const address = async (id: string | null) => {
    if (!id) return null;
    const found = await trx("cart_address")
      .where({ id })
      .whereNull("deleted_at")
      .first();
    if (!found) unavailable();
    return found;
  };
  const items = await trx("cart_line_item")
    .where({ cart_id: cartId })
    .whereNull("deleted_at")
    .orderBy("id")
    .limit(201);
  if (!items.length || items.length > 200) unavailable();
  const shipping = await trx("cart_shipping_method")
    .where({ cart_id: cartId })
    .whereNull("deleted_at")
    .orderBy("id")
    .limit(21);
  if (shipping.length > 20) unavailable();
  const children = async (table: string, key: string, ids: string[]) => {
    const rows = await trx(table)
      .whereIn(key, ids)
      .whereNull("deleted_at")
      .orderBy("id")
      .limit(20001);
    if (rows.length > 20000) unavailable();
    return rows;
  };
  const itemIds = items.map((i) => i.id),
    shippingIds = shipping.map((s) => s.id);
  const tax = await children("cart_line_item_tax_line", "item_id", itemIds);
  const discount = await children(
    "cart_line_item_adjustment",
    "item_id",
    itemIds,
  );
  const shippingTax = await children(
    "cart_shipping_method_tax_line",
    "shipping_method_id",
    shippingIds,
  );
  const shippingDiscount = await children(
    "cart_shipping_method_adjustment",
    "shipping_method_id",
    shippingIds,
  );
  const credits = await trx("credit_line")
    .where({ cart_id: cartId })
    .whereNull("deleted_at")
    .orderBy("id")
    .limit(101);
  if (credits.length > 100) unavailable();
  // Compare raw/scalar before native total decoration can replace the scalar values.
  // PostgreSQL numeric remains text; never coerce prices to JS numbers here.
  const numberKeys = [
    "unit_price",
    "compare_at_unit_price",
    "amount",
    "rate",
    "quantity",
  ];
  for (const record of [
    ...items,
    ...shipping,
    ...tax,
    ...discount,
    ...shippingTax,
    ...shippingDiscount,
    ...credits,
  ]) {
    for (const key of numberKeys) {
      const value = record[key],
        raw = record[`raw_${key}`];
      if (value === undefined || value === null) continue;
      const canonical = canonicalCryptoAmount(
        typeof value === "number" ? String(value) : value,
      );
      if (
        canonical === null ||
        (raw != null &&
          canonicalCryptoAmount(
            typeof raw.value === "number" ? String(raw.value) : raw.value,
          ) !== canonical)
      )
        unavailable();
    }
  }
  const dto = {
    ...cart,
    shipping_address: await address(cart.shipping_address_id),
    billing_address: await address(cart.billing_address_id),
    items: items.map((i) => ({
      ...i,
      quantity: Number(i.quantity),
      tax_lines: tax.filter((t) => t.item_id === i.id),
      adjustments: discount.filter((d) => d.item_id === i.id),
    })),
    shipping_methods: shipping.map((s) => ({
      ...s,
      tax_lines: shippingTax.filter((t) => t.shipping_method_id === s.id),
      adjustments: shippingDiscount.filter(
        (d) => d.shipping_method_id === s.id,
      ),
    })),
    credit_lines: credits,
  };
  // Installed Medusa utility is the pinned total computation, not a bespoke SQL tax formula.
  const decorated = decorateCartTotals(dto as never);
  createRawPropertiesFromBigNumber(decorated);
  const serialized = JSON.parse(JSON.stringify(decorated));
  const quote = checkoutOrderQuote(serialized);
  const quoteHash = checkoutOrderQuoteHash(serialized);
  return { cart: serialized, quote, quote_hash: quoteHash };
}
