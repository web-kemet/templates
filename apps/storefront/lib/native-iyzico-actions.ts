"use server";
import { isIP } from "node:net";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { store, currentCart, currentCartId } from "./commerce";
import { customerToken } from "./customer";
import { currentCheckoutOwner } from "./checkout-owner";
import {
  checkoutRevision,
  checkoutDisplayedPriceRevision,
  shippingQuotes,
  checkoutCountries,
} from "./checkout";
import {
  nativeIyzicoTestRequested,
  parseNativeIyzicoSetup,
  nativeIyzicoHostedUrl,
} from "./native-iyzico-policy";
import { parseNativeStripeCompletion } from "./native-stripe-policy";
import { addressInput } from "./checkout-validation";
import type { NativeFinishState } from "./native-checkout-session";
export type NativeIyzicoStartState = {
  status?: "disabled" | "delivery" | "identity" | "review" | "owner";
};
async function enabled() {
  return (
    nativeIyzicoTestRequested(process.env) &&
    parseNativeIyzicoSetup(await store<unknown>("/iyzico-checkout/config"))
  );
}
function bridge() {
  const value =
    process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true"
      ? process.env.PAYMENT_CHECKOUT_BRIDGE_SECRET
      : process.env.IYZICO_CHECKOUT_BRIDGE_SECRET;
  if (!value || value.length < 32) throw Error("iyzico checkout unavailable");
  return value;
}
export async function startNativeIyzico(
  _previous: NativeIyzicoStartState,
  form: FormData,
): Promise<NativeIyzicoStartState> {
  let destination: string;
  try {
    if (!(await enabled())) return { status: "disabled" };
    const cart = await currentCart();
    if (!cart) return { status: "delivery" };
    const revision = checkoutRevision(cart),
      priceRevision = checkoutDisplayedPriceRevision(cart);
    if (
      form.get("revision") !== revision ||
      form.get("price_revision") !== priceRevision ||
      cart.metadata?.checkout_delivery_revision !== revision ||
      cart.shipping_methods?.length !== 1
    )
      return { status: "delivery" };
    const fields = new FormData();
    for (const [key, value] of Object.entries(cart.shipping_address || {}))
      fields.set(key, value);
    fields.set("email", cart.email || "");
    const countries = await checkoutCountries(cart);
    if (
      Object.keys(
        addressInput(
          fields,
          countries.map((country) => country.iso_2),
        ).errors,
      ).length
    )
      return { status: "delivery" };
    const quotes = await shippingQuotes(cart);
    if (
      !quotes.options.some(
        (option) =>
          option.id === cart.shipping_methods![0].shipping_option_id &&
          option.amount === cart.shipping_methods![0].amount,
      )
    )
      return { status: "delivery" };
    const identity = form.get("identity_number");
    if (
      typeof identity !== "string" ||
      !/^[0-9]{5,20}$/.test(identity) ||
      form.get("billing_same_as_shipping") !== "on"
    )
      return { status: "identity" };
    const owner = await currentCheckoutOwner();
    if (!owner) return { status: "owner" };
    // Deployment must strip/overwrite this header at its trusted ingress. Never
    // accept a form IP, ambiguous forwarded-for list, or a fabricated fallback.
    const header = process.env.IYZICO_TRUSTED_IP_HEADER;
    if (!header || !["x-real-ip", "cf-connecting-ip"].includes(header))
      return { status: "disabled" };
    const ip = (await headers()).get(header);
    if (!ip || !isIP(ip)) return { status: "disabled" };
    const result = await store<{ status?: string; checkout_url?: unknown }>(
      "/iyzico-checkout/handoff",
      {
        cart_id: cart.id,
        delivery_revision: revision,
        price_revision: priceRevision,
        identity_number: identity,
        trusted_ip: ip,
        billing_same_as_shipping: true,
      },
      "POST",
      await customerToken(),
      bridge(),
      owner,
    );
    if (result.status !== "ready") return { status: "review" };
    destination = nativeIyzicoHostedUrl(result.checkout_url);
  } catch {
    return { status: "review" };
  }
  // Outside catch: a Next redirect intentionally throws. Never use form destinations.
  redirect(destination);
}
export async function completeNativeIyzicoOrder(): Promise<NativeFinishState> {
  try {
    if (
      process.env.MERCHANT_TEST_CHECKOUT_ENABLED !== "true" &&
      !(await enabled())
    )
      return { status: "unavailable" };
    const cartId = await currentCartId(),
      owner = await currentCheckoutOwner();
    if (!cartId || !owner) return { status: "unavailable" };
    const result = await store<{ status?: string; order?: unknown }>(
      "/iyzico-checkout/complete",
      { cart_id: cartId },
      "POST",
      await customerToken(),
      bridge(),
      owner,
    );
    if (result.status !== "order") return { status: "pending" };
    const order = parseNativeStripeCompletion({
      type: "order",
      order: result.order,
    });
    return order ? { status: "order", order } : { status: "pending" };
  } catch {
    return { status: "pending" };
  }
}
