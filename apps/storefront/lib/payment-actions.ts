"use server";
import { currentCheckoutOwner } from "./checkout-owner";
import { customerToken } from "./customer";
import { parsePaymentReturn } from "./payment-return-policy";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { currentCart, currentCartId, store } from "./commerce";
import {
  checkoutDisplayedPriceRevision,
  checkoutRevision,
  shippingQuotes,
  checkoutCountries,
} from "./checkout";
import { addressInput } from "./checkout-validation";
import { hostedCheckoutUrl, paymentCheckoutEnabled } from "./payment-checkout";
export type PaymentStartState = {
  notice?: "disabled" | "delivery" | "review" | "connection";
};
export async function startHostedPayment(
  _previous: PaymentStartState,
  form: FormData,
): Promise<PaymentStartState> {
  if (!paymentCheckoutEnabled()) return { notice: "disabled" };
  let destination: string;
  try {
    const cart = await currentCart();
    if (!cart?.items.length || cart.completed_at) return { notice: "delivery" };
    const countries = await checkoutCountries(cart);
    const values = new FormData();
    for (const [k, v] of Object.entries(cart.shipping_address || {}))
      values.set(k, v);
    values.set("email", cart.email || "");
    const address = addressInput(
      values,
      countries.map((c) => c.iso_2),
    );
    const country = address.values.country_code;
    const approved = (process.env.NOWPAYMENTS_APPROVED_SHIPPING_COUNTRIES || "")
      .split(",")
      .map((c) => c.trim().toLowerCase())
      .filter(Boolean);
    // Shipping eligibility is only an additional gate, never merchant legal approval.
    if (country === "tr" || !approved.includes(country))
      return { notice: "disabled" };
    const revision = checkoutRevision(cart);
    if (
      Object.keys(address.errors).length ||
      form.get("revision") !== revision ||
      form.get("price_revision") !== checkoutDisplayedPriceRevision(cart) ||
      cart.metadata?.checkout_delivery_revision !== revision
    )
      return { notice: "delivery" };
    const quotes = await shippingQuotes(cart);
    if (
      cart.shipping_methods?.length !== 1 ||
      !quotes.options.some(
        (q) =>
          q.id === cart.shipping_methods![0].shipping_option_id &&
          q.amount === cart.shipping_methods![0].amount,
      )
    )
      return { notice: "delivery" };
    const owner = await currentCheckoutOwner();
    if (!owner) return { notice: "disabled" };
    const bridge =
      process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true"
        ? process.env.PAYMENT_CHECKOUT_BRIDGE_SECRET
        : process.env.NOWPAYMENTS_CHECKOUT_BRIDGE_SECRET;
    if (!bridge || bridge.length < 32) return { notice: "disabled" };
    const result = await store<{ checkout_url?: string; status?: string }>(
      "/nowpayments/handoff",
      {
        cart_id: cart.id,
        amount: cart.total,
        currency: cart.currency_code,
        delivery_revision: revision,
        price_revision: checkoutDisplayedPriceRevision(cart),
      },
      "POST",
      await customerToken(),
      bridge,
      owner,
    );
    if (result.status === "checkout_changed") {
      const locale = form.get("locale") === "ar" ? "ar" : "en";
      revalidatePath(`/${locale}/checkout`);
      return { notice: "delivery" };
    }
    destination = hostedCheckoutUrl(result.checkout_url);
  } catch {
    return { notice: "connection" };
  }
  // Outside catch: Next redirects throw. Never accept a client-supplied URL/session/cart.
  redirect(destination);
}

export type FinalizeState = {
  notice?: "pending" | "review" | "unavailable" | "order";
};
export async function finalizeHostedPayment(
  _previous: FinalizeState,
  form: FormData,
): Promise<FinalizeState> {
  if (!paymentCheckoutEnabled()) return { notice: "unavailable" };
  try {
    const id = await currentCartId();
    const owner = await currentCheckoutOwner();
    if (!owner) return { notice: "unavailable" };
    const bridge =
      process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true"
        ? process.env.PAYMENT_CHECKOUT_BRIDGE_SECRET
        : process.env.NOWPAYMENTS_CHECKOUT_BRIDGE_SECRET;
    if (!id || !bridge || bridge.length < 32) return { notice: "unavailable" };
    const response = await store<unknown>(
      "/nowpayments/native-complete",
      { cart_id: id },
      "POST",
      await customerToken(),
      bridge,
      owner,
    );
    const result = parsePaymentReturn(response);
    if (result.status === "order") return { notice: "order" };
    return { notice: result.status === "pending" ? "pending" : "review" };
  } catch {
    return { notice: "review" };
  }
}
