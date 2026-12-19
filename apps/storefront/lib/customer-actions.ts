"use server";
import { checkoutOwnerCookieName } from "./checkout-owner";
import { cartCookieOptions } from "./cart-cookies";
import { cartCookieName } from "./cart-cookie-name";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { store, currentCart } from "./commerce";
import {
  authenticate,
  currentCustomer,
  customerToken,
  customerAddresses,
  setCustomerSession,
  type Customer,
} from "./customer";
import { allowAuthAttempt } from "./auth-limit";
function localeOf(form: FormData) {
  return form.get("locale") === "ar" ? "ar" : "en";
}
function text(form: FormData, name: string, max = 200) {
  const value = String(form.get(name) || "").trim();
  if (value.length > max) throw new Error("Field too long");
  return value;
}
export async function customerAuth(form: FormData) {
  const locale = localeOf(form);
  const operation = form.get("operation") === "register" ? "register" : "login";
  let failed = false;
  let cartNotLinked = false;
  try {
    const email = text(form, "email", 254).toLowerCase();
    const password = String(form.get("password") || "");
    if (
      !/^\S+@\S+\.\S+$/.test(email) ||
      password.length > 128 ||
      password.length < (operation === "register" ? 12 : 1)
    )
      throw new Error("Invalid credentials");
    if (!allowAuthAttempt(operation, email)) throw new Error("Try again later");
    const first_name =
      operation === "register" ? text(form, "first_name", 100) : "";
    const last_name =
      operation === "register" ? text(form, "last_name", 100) : "";
    if (operation === "register" && (!first_name || !last_name))
      throw new Error("Missing name");
    let token = await authenticate(operation, email, password);
    if (operation === "register") {
      await store<{ customer: Customer }>(
        "/customers",
        { email, first_name, last_name },
        "POST",
        token,
      );
      token = await authenticate("login", email, password);
    }
    // Verify the token is attached to a customer, not just a pending identity.
    await store("/customers/me", undefined, "GET", token);
    await setCustomerSession(token);
    try {
      const cart = await currentCart();
      if (cart) await store(`/carts/${cart.id}/customer`, {}, "POST", token);
    } catch {
      cartNotLinked = true;
    }
  } catch {
    failed = true;
  }
  revalidatePath(`/${locale}`, "layout");
  redirect(
    `/${locale}/account${failed ? `?view=${operation === "register" ? "register" : "login"}&error=auth` : `?saved=signin${cartNotLinked ? "&notice=cart" : ""}`}`,
  );
}
export async function customerLogout(form: FormData) {
  const locale = localeOf(form);
  (await cookies()).delete("bubbles-customer");
  (await cookies()).delete("bubbles-cart");
  (await cookies()).set(
    cartCookieName(process.env.STOREFRONT_EMBEDDED_PREVIEW === "true"),
    "",
    { ...(await cartCookieOptions()), maxAge: 0 },
  );
  (await cookies()).set(checkoutOwnerCookieName(), "", {
    ...(await cartCookieOptions()),
    maxAge: 0,
  });
  revalidatePath(`/${locale}`, "layout");
  redirect(`/${locale}/account?saved=signout`);
}
export async function updateProfile(form: FormData) {
  const locale = localeOf(form);
  let failed = false;
  try {
    const customer = await currentCustomer(),
      token = await customerToken();
    if (!customer || !token) throw new Error("Unauthorized");
    const first_name = text(form, "first_name", 100),
      last_name = text(form, "last_name", 100),
      phone = text(form, "phone", 40);
    if (!first_name || !last_name) throw new Error("Missing name");
    await store(
      "/customers/me",
      { first_name, last_name, phone },
      "POST",
      token,
    );
  } catch {
    failed = true;
  }
  revalidatePath(`/${locale}`, "layout");
  redirect(
    `/${locale}/account?${failed ? "error=profile" : "saved=profile"}#profile`,
  );
}
export async function manageCustomerAddress(form: FormData) {
  const locale = localeOf(form);
  let failed = false;
  try {
    const customer = await currentCustomer(),
      token = await customerToken();
    if (!customer || !token) throw new Error("Unauthorized");
    const operation = text(form, "operation");
    const id = text(form, "address");
    if (!["create", "update", "delete"].includes(operation))
      throw new Error("Unknown operation");
    if (operation !== "create") {
      const owned = await customerAddresses(token);
      if (!owned.some((a) => a.id === id)) throw new Error("Unknown address");
    }
    if (operation === "delete")
      await store(`/customers/me/addresses/${id}`, undefined, "DELETE", token);
    else {
      const address = {
        address_name: text(form, "address_name", 100),
        first_name: text(form, "first_name", 100),
        last_name: text(form, "last_name", 100),
        address_1: text(form, "address_1"),
        address_2: text(form, "address_2"),
        city: text(form, "city", 100),
        postal_code: text(form, "postal_code", 30),
        country_code: "sa",
        phone: text(form, "phone", 40),
      };
      if (
        !address.first_name ||
        !address.last_name ||
        !address.address_1 ||
        !address.city ||
        !address.postal_code
      )
        throw new Error("Missing address");
      await store(
        `/customers/me/addresses${operation === "update" ? `/${id}` : ""}`,
        address,
        "POST",
        token,
      );
    }
  } catch {
    failed = true;
  }
  revalidatePath(`/${locale}`, "layout");
  redirect(
    `/${locale}/account?${failed ? "error=address" : "saved=address"}#addresses`,
  );
}

export async function requestReturn(form: FormData) {
  const locale = localeOf(form),
    id = String(form.get("order_id") || "");
  if (!/^order_[A-Za-z0-9]{1,100}$/.test(id)) redirect(`/${locale}/account`);
  let failed = false;
  try {
    const customer = await currentCustomer(),
      token = await customerToken();
    if (!customer || !token || form.get("confirm") !== "yes") throw Error();
    const raw = String(form.get("quantity") || "");
    if (!/^[1-9][0-9]{0,6}$/.test(raw)) throw Error();
    await store(
      `/customer-orders/${id}/return-request`,
      {
        line_item_id: String(form.get("line_item_id") || ""),
        quantity: Number(raw),
      },
      "POST",
      token,
    );
  } catch {
    failed = true;
  }
  revalidatePath(`/${locale}/account/orders/${id}`);
  redirect(
    `/${locale}/account/orders/${id}?return=${failed ? "unavailable" : "requested"}`,
  );
}
