import { createHash } from "node:crypto";
import type { Cart } from "./commerce";
/** Must match backend checkoutDisplayedPriceRevision; stale UI prices are not consent. */
export function checkoutDisplayedPriceRevision(c: Cart) {
  return createHash("sha256")
    .update(
      JSON.stringify({
        currency: c.currency_code,
        totals: [
          c.total,
          c.subtotal,
          c.tax_total,
          c.shipping_total,
          c.discount_total,
        ].map(String),
        items: (c.items || [])
          .map((i) => [
            i?.id,
            i?.quantity,
            String(i?.unit_price),
            String(i?.total),
          ])
          .sort(),
        shipping: (c.shipping_methods || [])
          .map((s) => [s?.shipping_option_id, String(s?.amount)])
          .sort(),
      }),
    )
    .digest("hex");
}
