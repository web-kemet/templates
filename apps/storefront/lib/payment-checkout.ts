import "server-only";
export { hostedCheckoutUrl } from "./payment-policy";
import { currentCart, store } from "./commerce";
// Release gate: source review + deployment acceptance required; env alone cannot activate.
const storefrontPaymentReleaseAccepted: boolean = false;
export type CheckoutSession = {
  amount: number;
  currency_code: string;
  id: string;
  provider_id: string;
  status: string;
  data?: { checkout_url?: string };
};
export function paymentCheckoutEnabled() {
  return (
    storefrontPaymentReleaseAccepted &&
    process.env.NOWPAYMENTS_STOREFRONT_ENABLED === "true" &&
    /^pp_nowpayments_[A-Za-z0-9_-]+$/.test(
      process.env.NOWPAYMENTS_PROVIDER_ID || "",
    )
  );
}
export async function cartPaymentCollection(cartId: string) {
  return (
    await store<{
      cart: {
        payment_collection?: {
          id: string;
          payment_sessions?: CheckoutSession[];
        };
      };
    }>(`/carts/${cartId}?fields=*payment_collection.payment_sessions`)
  ).cart.payment_collection;
}
export async function paymentReturnStatus(): Promise<
  "disabled" | "missing" | "pending" | "review" | "recorded" | "unavailable"
> {
  if (!paymentCheckoutEnabled()) return "disabled";
  try {
    const cart = await currentCart();
    if (!cart) return "missing";
    const sessions =
      (await cartPaymentCollection(cart.id))?.payment_sessions || [];
    const owned = sessions.filter(
      (s) => s.provider_id === process.env.NOWPAYMENTS_PROVIDER_ID,
    );
    if (owned.length !== 1) return owned.length ? "review" : "missing";
    // Stored Medusa state only, NOT a fresh provider check or proof of an order.
    if (owned[0].status === "captured") return "recorded";
    if (["error", "canceled"].includes(owned[0].status)) return "review";
    return "pending";
  } catch {
    return "unavailable";
  }
}
