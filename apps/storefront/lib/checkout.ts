import "server-only";
import { createHash } from "node:crypto";
import { store, type Cart } from "./commerce";
export type CheckoutCountry = { iso_2: string; display_name: string };
export type ShippingQuote = { id: string; name: string; amount: number };
export async function checkoutCountries(
  cart: Pick<Cart, "region_id">,
): Promise<CheckoutCountry[]> {
  const { region } = await store<{ region: { countries: CheckoutCountry[] } }>(
    `/regions/${cart.region_id}`,
  );
  return region.countries || [];
}
export function checkoutRevision(cart: Cart) {
  const a = cart.shipping_address || {};
  return createHash("sha256")
    .update(
      JSON.stringify({
        email: cart.email || "",
        address: [
          "first_name",
          "last_name",
          "address_1",
          "address_2",
          "city",
          "postal_code",
          "country_code",
          "phone",
        ].map((k) => a[k] || ""),
        items: cart.items
          .map((i) => [i.id, i.variant_id, i.quantity, i.unit_price])
          .sort(),
        codes: (cart.promotions || []).map((p) => p.code || p.id).sort(),
      }),
    )
    .digest("hex");
}
export async function shippingQuotes(cart: Cart) {
  const { coverage } = await store<{
    coverage: { supported: boolean; profile_id: string | null };
  }>(`/carts/${cart.id}/delivery-coverage`);
  if (!coverage.supported)
    return { options: [] as ShippingQuote[], unavailable: 0 };
  const { shipping_options } = await store<{
    shipping_options: {
      id: string;
      name: string;
      amount?: number;
      price_type: string;
      shipping_profile_id: string;
    }[];
  }>(`/shipping-options?cart_id=${cart.id}`);
  let unavailable = 0;
  const options: ShippingQuote[] = [];
  for (const option of shipping_options) {
    if (option.shipping_profile_id !== coverage.profile_id) continue;
    try {
      const amount =
        option.price_type === "calculated" || !Number.isFinite(option.amount)
          ? (
              await store<{ shipping_option: { amount: number } }>(
                `/shipping-options/${option.id}/calculate`,
                { cart_id: cart.id },
              )
            ).shipping_option.amount
          : option.amount!;
      if (!Number.isFinite(amount) || amount < 0)
        throw Error("No shipping quote");
      options.push({ id: option.id, name: option.name, amount });
    } catch {
      unavailable++;
    }
  }
  return { options, unavailable };
}

export { checkoutDisplayedPriceRevision } from "./checkout-price-policy";
