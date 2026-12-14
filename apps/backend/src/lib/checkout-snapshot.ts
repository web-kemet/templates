import { checkoutHash } from "./checkout-coordination";
export type CheckoutSnapshotCart = {
  total?: unknown;
  currency_code?: string;
  region_id?: string | null;
  email?: string | null;
  shipping_address?: unknown;
  metadata?: Record<string, unknown> | null;
  items?:
    | ({
        id?: string;
        variant_id?: string | null;
        quantity?: number;
        unit_price?: unknown;
        total?: unknown;
      } | null)[]
    | null;
  shipping_methods?:
    | ({ shipping_option_id?: string | null; amount?: unknown } | null)[]
    | null;
  promotions?: ({ id?: string } | null)[] | null;
};
export function checkoutSnapshot(c: CheckoutSnapshotCart) {
  return checkoutHash({
    total: String(c.total),
    currency: c.currency_code,
    region: c.region_id,
    email: c.email,
    address: [
      "first_name",
      "last_name",
      "address_1",
      "address_2",
      "city",
      "postal_code",
      "country_code",
      "phone",
    ].map(
      (k) =>
        (c.shipping_address as unknown as Record<string, unknown>)?.[k] || "",
    ),
    items: (c.items || [])
      .map((i) => [
        i?.id,
        i?.variant_id,
        i?.quantity,
        String(i?.unit_price),
        String(i?.total),
      ])
      .sort(),
    shipping: (c.shipping_methods || [])
      .map((s) => [s?.shipping_option_id, String(s?.amount)])
      .sort(),
    promotions: (c.promotions || []).map((p) => p?.id).sort(),
    revision: c.metadata?.checkout_delivery_revision,
  });
}
