import "server-only";
import { headers } from "next/headers";
import { merchantCookiePolicy } from "./merchant-cookie-policy";
export async function merchantCookieOptions() {
  const h = await headers();
  return merchantCookiePolicy({
    host: h.get("host") || "",
    forwardedHost: h.get("x-forwarded-host") || "",
    forwardedProto: h.get("x-forwarded-proto") || "",
    embeddedPreview: process.env.MERCHANT_EMBEDDED_PREVIEW === "true",
    forceSecure: process.env.MERCHANT_SECURE_COOKIES === "true",
  });
}
