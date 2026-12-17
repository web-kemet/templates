import "server-only";
import { currentCart, currentCartId, store } from "./commerce";
import { customerToken } from "./customer";
import {
  checkoutRevision,
  checkoutDisplayedPriceRevision,
  shippingQuotes,
  checkoutCountries,
} from "./checkout";
import { addressInput } from "./checkout-validation";
import {
  parseNativeStripeCompletion,
  type NativeStripeReceipt,
} from "./native-stripe-policy";
export type NativeSession = {
  id: string;
  provider_id: string;
  status: string;
  amount: number;
  currency_code: string;
  data?: Record<string, unknown>;
};
type Collection = { id: string; payment_sessions?: NativeSession[] };
export async function prepareNativeCheckout(
  form: FormData,
  providerId: string,
): Promise<
  | { status: "delivery" | "review" | "disabled" }
  | { status: "ready"; session: NativeSession; total: number; currency: string }
> {
  try {
    const cart = await currentCart();
    if (
      !cart ||
      cart.completed_at ||
      !cart.items.length ||
      !Number.isFinite(cart.total) ||
      cart.total <= 0
    )
      return { status: "delivery" };
    const revision = checkoutRevision(cart);
    if (
      form.get("revision") !== revision ||
      form.get("price_revision") !== checkoutDisplayedPriceRevision(cart) ||
      cart.metadata?.checkout_delivery_revision !== revision ||
      cart.shipping_methods?.length !== 1
    )
      return { status: "delivery" };
    const values = new FormData();
    for (const [key, value] of Object.entries(cart.shipping_address || {}))
      values.set(key, value);
    values.set("email", cart.email || "");
    const countries = await checkoutCountries(cart);
    if (
      Object.keys(
        addressInput(
          values,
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
    const token = await customerToken();
    const providers = await store<{ payment_providers: { id: string }[] }>(
      `/payment-providers?region_id=${encodeURIComponent(cart.region_id)}`,
      undefined,
      undefined,
      token,
    );
    if (
      !providers.payment_providers.some(
        (provider) => provider.id === providerId,
      )
    )
      return { status: "disabled" };
    // Native Medusa derives the collection/session amount. Never forward form amount/data/provider IDs.
    let collection = (
      await store<{ cart: { payment_collection?: Collection } }>(
        `/carts/${cart.id}?fields=*payment_collection.payment_sessions`,
        undefined,
        undefined,
        token,
      )
    ).cart.payment_collection;
    if (!collection)
      collection = (
        await store<{ payment_collection: Collection }>(
          "/payment-collections",
          { cart_id: cart.id },
          "POST",
          token,
        )
      ).payment_collection;
    if (!/^pay_col_[A-Za-z0-9]+$/.test(collection.id))
      return { status: "review" };
    let sessions = collection.payment_sessions ?? [];
    // Never replace an earlier session/invoice while it might still be payable.
    if (
      sessions.some((session) => session.provider_id !== providerId) ||
      sessions.length > 1
    )
      return { status: "review" };
    if (!sessions.length) {
      collection = (
        await store<{ payment_collection: Collection }>(
          `/payment-collections/${collection.id}/payment-sessions`,
          { provider_id: providerId },
          "POST",
          token,
        )
      ).payment_collection;
      sessions = collection.payment_sessions ?? [];
    }
    const fresh = await currentCart();
    if (
      !fresh ||
      checkoutRevision(fresh) !== revision ||
      checkoutDisplayedPriceRevision(fresh) !== form.get("price_revision") ||
      sessions.length !== 1
    )
      return { status: "review" };
    return {
      status: "ready",
      session: sessions[0],
      total: fresh.total,
      currency: fresh.currency_code,
    };
  } catch {
    return { status: "review" };
  }
}
export type NativeFinishState = {
  status?: "order" | "pending" | "unavailable";
  order?: NativeStripeReceipt;
};
export async function finishNativeCheckout(
  providerId: string,
): Promise<NativeFinishState> {
  try {
    const cartId = await currentCartId();
    if (!cartId) return { status: "unavailable" };
    const token = await customerToken();
    // Reconstruct provider identity from this browser's native cart, not a return URL.
    const cart = (
      await store<{ cart: { payment_collection?: Collection } }>(
        `/carts/${cartId}?fields=*payment_collection.payment_sessions`,
        undefined,
        undefined,
        token,
      )
    ).cart;
    const sessions = cart.payment_collection?.payment_sessions;
    if (
      !sessions ||
      sessions.length !== 1 ||
      sessions[0].provider_id !== providerId
    )
      return { status: "unavailable" };
    // Native complete-cart authorizes with the official provider and creates/replays the order.
    const result = await store<unknown>(
      `/carts/${cartId}/complete`,
      {},
      "POST",
      token,
    );
    const order = parseNativeStripeCompletion(result);
    return order ? { status: "order", order } : { status: "pending" };
  } catch {
    return { status: "pending" };
  }
}
