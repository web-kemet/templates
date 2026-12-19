import { timingSafeEqual } from "node:crypto";
import { emailProviderConfiguration } from "../email-provider-configuration";
export function customerEmailConfiguration(
  env: NodeJS.ProcessEnv = process.env,
) {
  if (
    env.CUSTOMER_AUTH_EMAIL_ENABLED !== "true" ||
    env.CUSTOMER_AUTH_SECURITY_ENABLED !== "true" ||
    !env.REDIS_URL
  )
    throw Error("Customer email unavailable");
  const { from, provider, key } = emailProviderConfiguration(env);
  const bridge = env.CUSTOMER_AUTH_BRIDGE_SECRET || "",
    origin = env.CUSTOMER_STOREFRONT_ORIGIN || "";
  if (
    !/^[A-Za-z0-9_-]{32,256}$/.test(bridge) ||
    [
      env.JWT_SECRET,
      env.COOKIE_SECRET,
      env.MERCHANT_AUTH_BRIDGE_SECRET,
      key,
    ].includes(bridge) ||
    new URL(origin).origin !== origin ||
    !origin.startsWith("https://")
  )
    throw Error("Invalid customer email configuration");
  return { bridge, origin, from, provider };
}
export function assertCustomerBridge(value: unknown) {
  const { bridge } = customerEmailConfiguration();
  if (
    typeof value !== "string" ||
    value.length !== bridge.length ||
    !timingSafeEqual(Buffer.from(value), Buffer.from(bridge))
  )
    throw Error("Unavailable");
}
