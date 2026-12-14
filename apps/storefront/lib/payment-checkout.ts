import "server-only";
export { hostedCheckoutUrl } from "./payment-policy";
import { currentCartId, store } from "./commerce";
// Release gate: source review + deployment acceptance required; env alone cannot activate.
import { storefrontPaymentReleaseAccepted } from "./payment-release";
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
export type PaymentReturn = {
  status:
    | "disabled"
    | "missing"
    | "pending"
    | "review"
    | "unavailable"
    | "order";
  order?: {
    display_id: number;
    total: number;
    currency_code: string;
    details?: {
      items: {
        title: string;
        variant: string | null;
        quantity: number;
        unit_price: number;
        total: number;
      }[];
      items_truncated: boolean;
      subtotal: number;
      shipping_total: number;
      tax_total: number;
      discount_total: number;
    } | null;
  };
};
export async function paymentReturnStatus(): Promise<PaymentReturn> {
  if (!paymentCheckoutEnabled()) return { status: "disabled" };
  try {
    const id = await currentCartId();
    if (!id) return { status: "missing" };
    const bridge = process.env.NOWPAYMENTS_CHECKOUT_BRIDGE_SECRET;
    if (!bridge || bridge.length < 32) return { status: "unavailable" };
    return await store<PaymentReturn>(
      "/nowpayments/status",
      { cart_id: id },
      "POST",
      undefined,
      bridge,
    );
  } catch {
    return { status: "unavailable" };
  }
}
