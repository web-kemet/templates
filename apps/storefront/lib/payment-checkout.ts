import "server-only";
import { currentCheckoutOwner } from "./checkout-owner";
import { customerToken } from "./customer";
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
  if (
    process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true" &&
    process.env.NOWPAYMENTS_MERCHANT_CHECKOUT_ENABLED === "true" &&
    process.env.PAYMENT_CHECKOUT_STAGE === "isolated-staging" &&
    (process.env.PAYMENT_CHECKOUT_BRIDGE_SECRET || "").length >= 32
  )
    return true;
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
export type { PaymentReturn } from "./payment-return-policy";
import {
  parsePaymentReturn,
  type PaymentReturn,
} from "./payment-return-policy";
export async function paymentReturnStatus(): Promise<PaymentReturn> {
  if (!paymentCheckoutEnabled()) return { status: "disabled" };
  try {
    const id = await currentCartId();
    if (!id) return { status: "missing" };
    const owner = await currentCheckoutOwner();
    if (!owner) return { status: "unavailable" };
    const bridge =
      process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true"
        ? process.env.PAYMENT_CHECKOUT_BRIDGE_SECRET
        : process.env.NOWPAYMENTS_CHECKOUT_BRIDGE_SECRET;
    if (!bridge || bridge.length < 32) return { status: "unavailable" };
    return parsePaymentReturn(
      await store<unknown>(
        "/nowpayments/native-status",
        { cart_id: id },
        "POST",
        await customerToken(),
        bridge,
        owner,
      ),
    );
  } catch {
    return { status: "unavailable" };
  }
}
