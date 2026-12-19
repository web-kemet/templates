"use server";
import { currentCustomer, customerToken, customerAddresses } from "./customer";
import { savedCheckoutAddress } from "./checkout-validation";
import { revalidatePath } from "next/cache";
import { currentCart, store, type Cart } from "./commerce";
import {
  addressInput,
  addressFields,
  type AddressState,
} from "./checkout-validation";
import {
  checkoutCountries,
  checkoutRevision,
  shippingQuotes,
} from "./checkout";
export async function saveCheckoutAddress(
  _previous: AddressState,
  form: FormData,
): Promise<AddressState> {
  const locale = form.get("locale") === "ar" ? "ar" : "en";
  let result: AddressState = {
    values: addressInput(form, []).values,
    errors: {},
    notice: "connection",
  };
  try {
    const cart = await currentCart();
    if (!cart?.items.length) return { ...result, notice: "empty" };
    const countries = await checkoutCountries(cart);
    const input = addressInput(
      form,
      countries.map((c) => c.iso_2),
    );
    result = { ...input, notice: "invalid" };
    if (Object.keys(input.errors).length) return result;
    const { email, ...address } = input.values;
    await store(`/carts/${cart.id}`, {
      email,
      shipping_address: address,
      billing_address: address,
      metadata: { ...(cart.metadata || {}), checkout_delivery_revision: null },
    });
    result.notice = "tax";
    await store(`/carts/${cart.id}/taxes`, {});
    result.notice = "saved";
  } catch {
    /* Preserve values and safe notice; never expose backend messages/PII. */
  }
  revalidatePath(`/${locale}/checkout`);
  return result;
}
export type SavedAddressState = {
  notice?: "saved" | "invalid" | "connection" | "tax" | "empty";
};
export async function applySavedCheckoutAddress(
  _previous: SavedAddressState,
  form: FormData,
): Promise<SavedAddressState> {
  const locale = form.get("locale") === "ar" ? "ar" : "en";
  let result: SavedAddressState = { notice: "invalid" };
  try {
    if (form.get("confirm") !== "yes") return result;
    const customer = await currentCustomer(),
      token = await customerToken();
    if (!customer || !token) return result;
    const current = await currentCart();
    if (!current?.items.length) return { notice: "empty" };
    // An authenticated address must never be copied into another customer's or a
    // guest cart when cart transfer failed. No posted cart/customer ID is trusted.
    const { cart } = await store<{ cart: Cart }>(
      `/carts/${current.id}?fields=+customer_id`,
      undefined,
      "GET",
      token,
    );
    if (cart.completed_at || cart.customer_id !== customer.id) return result;
    const countries = await checkoutCountries(cart);
    const values = savedCheckoutAddress(
      await customerAddresses(token),
      form.get("saved_address"),
      customer.email,
      countries.map((c) => c.iso_2),
    );
    const { email, ...address } = values;
    result = { notice: "connection" };
    await store(
      `/carts/${cart.id}`,
      {
        email,
        shipping_address: address,
        billing_address: address,
        metadata: {
          ...(cart.metadata || {}),
          checkout_delivery_revision: null,
        },
      },
      "POST",
      token,
    );
    result = { notice: "tax" };
    await store(`/carts/${cart.id}/taxes`, {}, "POST", token);
    result = { notice: "saved" };
  } catch {
    /* No address/token details in failures. Partial tax failure stays explicit. */
  }
  revalidatePath(`/${locale}/checkout`);
  return result;
}

export type ShippingState = {
  notice?: "saved" | "stale" | "invalid" | "connection" | "empty";
};
export async function saveCheckoutShipping(
  _previous: ShippingState,
  form: FormData,
): Promise<ShippingState> {
  const locale = form.get("locale") === "ar" ? "ar" : "en";
  let result: ShippingState = { notice: "connection" };
  try {
    const cart = await currentCart();
    if (!cart?.items.length) return { notice: "empty" };
    if (
      !cart.shipping_address?.address_1 ||
      form.get("revision") !== checkoutRevision(cart)
    )
      return { notice: "stale" };
    const storedAddress = new FormData();
    for (const field of addressFields)
      storedAddress.set(
        field,
        field === "email"
          ? cart.email || ""
          : cart.shipping_address?.[field] || "",
      );
    const countries = await checkoutCountries(cart);
    if (
      Object.keys(
        addressInput(
          storedAddress,
          countries.map((c) => c.iso_2),
        ).errors,
      ).length
    )
      return { notice: "stale" };
    const option = String(form.get("option") || "");
    const { options } = await shippingQuotes(cart);
    if (!options.some((o) => o.id === option)) return { notice: "invalid" };
    await store(`/carts/${cart.id}/shipping-methods`, { option_id: option });
    await store(`/carts/${cart.id}/taxes`, {});
    const refreshed = (await store<{ cart: Cart }>(`/carts/${cart.id}`)).cart;
    await store(`/carts/${cart.id}`, {
      metadata: {
        ...(refreshed.metadata || {}),
        checkout_delivery_revision: checkoutRevision(refreshed),
      },
    });
    result = { notice: "saved" };
  } catch {
    /* Selection/tax/confirmation can partially succeed; re-render actual cart totals. */
  }
  revalidatePath(`/${locale}/checkout`);
  return result;
}
