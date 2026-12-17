import "server-only";
import { headers } from "next/headers";
import { cartCookiePolicy } from "./cart-cookie-policy";
export async function cartCookieOptions() {
  const h = await headers();
  return cartCookiePolicy({
    host: h.get("host") || "",
    forwardedHost: h.get("x-forwarded-host") || "",
    forwardedProto: h.get("x-forwarded-proto") || "",
    embeddedPreview: process.env.STOREFRONT_EMBEDDED_PREVIEW === "true",
    forceSecure: process.env.STOREFRONT_SECURE_COOKIES === "true",
  });
}
