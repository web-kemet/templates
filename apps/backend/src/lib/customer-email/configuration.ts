import { timingSafeEqual } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { customerEmailDelivery } from "./provider-settings";
import { emailProviderConfiguration } from "../email-provider-configuration";
export function customerEmailConfiguration(
  env: NodeJS.ProcessEnv = process.env,
  delivery?: ReturnType<typeof emailProviderConfiguration>,
) {
  if (
    (env.CUSTOMER_AUTH_EMAIL_ENABLED !== "true" && !delivery) ||
    env.CUSTOMER_AUTH_SECURITY_ENABLED !== "true" ||
    !env.REDIS_URL
  )
    throw Error("Customer email unavailable");
  const { from, provider, key } = delivery ?? emailProviderConfiguration(env);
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

/** Merchant activation changes delivery only; security/queue/origin infrastructure must still be provisioned. */
export async function runtimeCustomerEmailConfiguration(
  scope: MedusaContainer,
) {
  const delivery = await customerEmailDelivery(scope);
  const config =
    process.env.EMAIL_PROVIDER_SETTINGS_ENABLED !== "true"
      ? customerEmailConfiguration()
      : customerEmailConfiguration(process.env, delivery);
  return { ...config, delivery };
}
export async function assertRuntimeCustomerBridge(
  scope: MedusaContainer,
  value: unknown,
) {
  const { bridge } = await runtimeCustomerEmailConfiguration(scope);
  if (
    typeof value !== "string" ||
    Buffer.byteLength(value) !== Buffer.byteLength(bridge) ||
    !timingSafeEqual(Buffer.from(value), Buffer.from(bridge))
  )
    throw Error("Unavailable");
}
