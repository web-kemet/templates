import { orderDisplayAmount } from "./order-summary";
import { checkoutHash } from "./checkout-coordination";
import type { CheckoutSnapshotCart } from "./checkout-snapshot";
import { checkoutSnapshot } from "./checkout-snapshot";

type PricedRow = {
  id?: string;
  unit_price?: unknown;
  quantity?: number;
  total?: unknown;
  subtotal?: unknown;
  tax_total?: unknown;
  discount_total?: unknown;
  is_tax_inclusive?: boolean;
  amount?: unknown;
  shipping_option_id?: string | null;
  tax_lines?: ({ rate?: number; code?: string | null } | null)[] | null;
  adjustments?: ({ amount?: unknown; code?: string | null } | null)[] | null;
};
export type PricingCart = CheckoutSnapshotCart & {
  subtotal?: unknown;
  tax_total?: unknown;
  shipping_total?: unknown;
  discount_total?: unknown;
  items?: (PricedRow | null)[] | null;
  shipping_methods?: (PricedRow | null)[] | null;
};
/** Financial evidence only; IDs/timestamps of regenerated tax rows are not prices. */
export function checkoutPricingFingerprint(cart: PricingCart) {
  const row = (r: PricedRow | null) => [
    r?.id,
    r?.shipping_option_id,
    r?.quantity,
    String(r?.unit_price),
    String(r?.amount),
    String(r?.total),
    String(r?.subtotal),
    String(r?.tax_total),
    String(r?.discount_total),
    r?.is_tax_inclusive,
    (r?.tax_lines || []).map((t) => [t?.code, String(t?.rate)]).sort(),
    (r?.adjustments || []).map((a) => [a?.code, String(a?.amount)]).sort(),
  ];
  return checkoutHash({
    snapshot: checkoutSnapshot(cart),
    totals: [
      cart.total,
      cart.subtotal,
      cart.tax_total,
      cart.shipping_total,
      cart.discount_total,
    ].map(String),
    items: (cart.items || []).map(row).sort(),
    shipping: (cart.shipping_methods || []).map(row).sort(),
  });
}
export function checkoutPricingChanged(
  before: PricingCart,
  after: PricingCart,
) {
  return (
    checkoutPricingFingerprint(before) !== checkoutPricingFingerprint(after)
  );
}

/** Matches storefront displayed-price revision; not a client-authoritative price. */
export function checkoutDisplayedPriceRevision(c: PricingCart) {
  return checkoutHash({
    currency: c.currency_code,
    totals: [
      c.total,
      c.subtotal,
      c.tax_total,
      c.shipping_total,
      c.discount_total,
    ].map(String),
    items: (c.items || [])
      .map((i) => [i?.id, i?.quantity, String(i?.unit_price), String(i?.total)])
      .sort(),
    shipping: (c.shipping_methods || [])
      .map((s) => [s?.shipping_option_id, String(s?.amount)])
      .sort(),
  });
}

/** Missing computed fields must never compare as equal strings such as undefined. */
export function checkoutPricingEvidenceValid(c: PricingCart) {
  if (
    [c.total, c.subtotal, c.tax_total, c.shipping_total, c.discount_total].some(
      (v) => orderDisplayAmount(v) === null,
    ) ||
    Number(c.total) <= 0 ||
    !c.items?.length ||
    c.shipping_methods?.length !== 1
  )
    return false;
  if (
    c.items.some(
      (i) =>
        !i ||
        !i.id ||
        !Number.isSafeInteger(i.quantity) ||
        Number(i.quantity) < 1 ||
        orderDisplayAmount(i.unit_price) === null ||
        orderDisplayAmount(i.total) === null,
    )
  )
    return false;
  return c.shipping_methods.every(
    (s) =>
      s &&
      typeof s.shipping_option_id === "string" &&
      orderDisplayAmount(s.amount) !== null,
  );
}
