import "server-only";
import { cookies } from "next/headers";
export function checkoutOwnerCookieName() {
  return process.env.STOREFRONT_EMBEDDED_PREVIEW === "true"
    ? "bubbles-checkout-owner-preview"
    : "bubbles-checkout-owner";
}
export async function currentCheckoutOwner() {
  const value = (await cookies()).get(checkoutOwnerCookieName())?.value;
  return value && /^[a-f0-9]{64}$/.test(value) ? value : null;
}
