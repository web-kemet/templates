"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentCart, region, store, type Cart } from "./commerce";
import { currentCustomer, customerToken } from "./customer";
import { cartQuantity, couponCode, couponApplied } from "./cart-validation";
function localeOf(form: FormData) {
  return form.get("locale") === "ar" ? "ar" : "en";
}
export async function cartAction(form: FormData) {
  const locale = localeOf(form);
  const operation = String(form.get("operation"));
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
      (await cookies()).set("bubbles-cart", cart.id, {
        httpOnly: true,
        sameSite: "lax",
        secure:
          process.env.STOREFRONT_SECURE_COOKIES === "true" ||
          (await headers()).get("x-forwarded-proto") === "https",
        path: "/",
        maxAge: 60 * 60 * 24 * 7,
      });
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
  const result = failed
    ? `error=${["add", "quantity", "remove", "coupon"].includes(operation) ? operation : "cart"}`
    : `saved=${saved}`;
  redirect(`/${locale}/cart?${result}`);
}
