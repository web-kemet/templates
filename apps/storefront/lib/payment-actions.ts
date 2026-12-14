"use server";
import { redirect } from "next/navigation";
import { currentCart, store } from "./commerce";
import {
  checkoutRevision,
  shippingQuotes,
  checkoutCountries,
} from "./checkout";
import { addressInput } from "./checkout-validation";
import {
  cartPaymentCollection,
  hostedCheckoutUrl,
  paymentCheckoutEnabled,
} from "./payment-checkout";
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
    const provider = process.env.NOWPAYMENTS_PROVIDER_ID!;
    const { payment_providers } = await store<{
      payment_providers: { id: string }[];
    }>(`/payment-providers?region_id=${cart.region_id}`);
    if (!payment_providers.some((p) => p.id === provider))
      return { notice: "disabled" };
    let collection = await cartPaymentCollection(cart.id);
    if (!collection)
      collection = (
        await store<{ payment_collection: { id: string } }>(
          "/payment-collections",
          { cart_id: cart.id },
        )
      ).payment_collection;
    const sessions = collection.payment_sessions || [];
    if (sessions.length > 1 || sessions.some((s) => s.provider_id !== provider))
      return { notice: "review" };
    let session = sessions[0];
    if (!session) {
      const result = await store<{
        payment_collection: { payment_sessions: typeof sessions };
      }>(`/payment-collections/${collection.id}/payment-sessions`, {
        provider_id: provider,
      });
      if (result.payment_collection.payment_sessions.length !== 1)
        return { notice: "review" };
      session = result.payment_collection.payment_sessions[0];
    }
    if (
      session.provider_id !== provider ||
      !["pending", "requires_more"].includes(session.status)
    )
      return { notice: "review" };
    if (
      Number(session.amount) !== cart.total ||
      session.currency_code !== cart.currency_code
    )
      return { notice: "review" };
    const fresh = await currentCart();
    if (
      !fresh ||
      fresh.id !== cart.id ||
      checkoutRevision(fresh) !== revision ||
      fresh.total !== cart.total ||
      fresh.metadata?.checkout_delivery_revision !== revision
    )
      return { notice: "review" };
    destination = hostedCheckoutUrl(session.data?.checkout_url);
  } catch {
    return { notice: "connection" };
  }
  // Outside catch: Next redirects throw. Never accept a client-supplied URL/session/cart.
  redirect(destination);
}
