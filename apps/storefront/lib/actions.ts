"use server";
import { randomUUID, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  currentCart,
  currentCartId,
  region,
  store,
  type Cart,
} from "./commerce";
import { currentCustomer, customerToken } from "./customer";
import { cartQuantity, couponCode, couponApplied } from "./cart-validation";
import { nativeIyzicoTestRequested } from "./native-iyzico-policy";
import { paymentCheckoutEnabled } from "./payment-checkout";
import { checkoutOwnerCookieName } from "./checkout-owner";
import { cartCookieOptions } from "./cart-cookies";
import { cartCookieName } from "./cart-cookie-name";
function localeOf(form: FormData) {
  return form.get("locale") === "ar" ? "ar" : "en";
}
async function mutateCart(form: FormData, operation: string) {
  const locale = localeOf(form);
  let failed = false;
  let saved = operation;
  try {
    let cart = await currentCart();
    if (!cart && operation === "add") {
      const r = await region();
      const token = (await currentCustomer())
        ? await customerToken()
        : undefined;
      cart = (
        await store<{ cart: Cart }>(
          "/carts",
          { region_id: r.id },
          "POST",
          token,
        )
      ).cart;
      // Bind only this newly created server-returned empty cart, never a form/cart cookie ID.
      // Release gate is false: existing demo carts and the parked preview remain unchanged.
      if (
        paymentCheckoutEnabled() ||
        nativeIyzicoTestRequested(process.env) ||
        process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true"
      ) {
        const capability = randomBytes(32).toString("hex");
        const iyzico = nativeIyzicoTestRequested(process.env);
        const merchant = process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true";
        const bridge = merchant
          ? process.env.PAYMENT_CHECKOUT_BRIDGE_SECRET
          : iyzico
            ? process.env.IYZICO_CHECKOUT_BRIDGE_SECRET
            : process.env.NOWPAYMENTS_CHECKOUT_BRIDGE_SECRET;
        if (!bridge || bridge.length < 32) throw Error("Checkout unavailable");
        const binding = await store<{ status: string }>(
          merchant
            ? "/merchant-checkout/native-owner"
            : iyzico
              ? "/iyzico-checkout/native-owner"
              : "/nowpayments/native-owner",
          { cart_id: cart.id },
          "POST",
          token,
          bridge,
          capability,
        );
        if (binding.status !== "bound") throw Error("Checkout unavailable");
        (await cookies()).set(
          checkoutOwnerCookieName(),
          capability,
          await cartCookieOptions(),
        );
      }
      (await cookies()).set(
        cartCookieName(process.env.STOREFRONT_EMBEDDED_PREVIEW === "true"),
        cart.id,
        await cartCookieOptions(),
      );
    }
    if (!cart) throw new Error("No cart");
    if (operation === "add") {
      const variant = String(form.get("variant"));
      if (!/^variant_[a-zA-Z0-9]+$/.test(variant))
        throw new Error("Invalid variant");
      const quantity = cartQuantity(form.get("quantity") ?? "1");
      const existing = cart.items.find((item) => item.variant_id === variant);
      if ((existing?.quantity || 0) + quantity > 100)
        throw new Error("Quantity limit exceeded");
      await store(`/carts/${cart.id}/line-items`, {
        variant_id: variant,
        quantity,
      });
    } else if (operation === "quantity" || operation === "remove") {
      const item = String(form.get("item"));
      if (!cart.items.some((i) => i.id === item))
        throw new Error("Unknown item");
      if (operation === "remove")
        await store(
          `/carts/${cart.id}/line-items/${item}`,
          undefined,
          "DELETE",
        );
      else {
        const quantity = cartQuantity(form.get("quantity"));
        await store(`/carts/${cart.id}/line-items/${item}`, { quantity });
      }
    } else if (operation === "coupon") {
      const code = couponCode(form.get("coupon"));
      const updated = await store<{ cart: Cart }>(`/carts/${cart.id}`, {
        promo_codes: code ? [code] : [],
      });
      // Medusa can return 200 while ignoring an ineligible/unknown code.
      if (code && !couponApplied(updated.cart.promotions, code))
        throw new Error("Coupon not applied");
      saved = code ? "coupon" : "coupon-removed";
    } else throw new Error("Unknown operation");
  } catch {
    failed = true;
  }
  revalidatePath(`/${locale}`, "layout");
  return { failed, saved, locale };
}
export async function addToCartAction(
  _previous: { status: string },
  form: FormData,
) {
  const { failed } = await mutateCart(form, "add");
  return {
    status: failed ? "error" : "success",
    variant: String(form.get("variant") || ""),
    receipt: randomUUID(),
  };
}
export async function cartAction(form: FormData) {
  const operation = String(form.get("operation"));
  const { failed, saved, locale } = await mutateCart(form, operation);
  const result = failed
    ? `error=${["add", "quantity", "remove", "coupon"].includes(operation) ? operation : "cart"}`
    : `saved=${saved}`;
  redirect(`/${locale}/cart?${result}`);
}

/** Separate browser request: never mistake Set-Cookie in a mutation for persistence. */
export async function confirmCartItem(variant: string) {
  if (!/^variant_[a-zA-Z0-9]+$/.test(variant)) return "unavailable";
  try {
    if (!(await currentCartId())) return "missing-session";
    const cart = await currentCart();
    return cart?.items.some(
      (item) => item.variant_id === variant && item.quantity > 0,
    )
      ? "verified"
      : "unavailable";
  } catch {
    return "unavailable";
  }
}
