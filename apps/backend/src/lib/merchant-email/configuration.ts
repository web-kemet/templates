import { timingSafeEqual } from "node:crypto";
export function merchantEmailConfiguration(
  env: NodeJS.ProcessEnv = process.env,
) {
  if (env.MERCHANT_AUTH_EMAIL_ENABLED !== "true")
    throw Error("Merchant email disabled");
  const key = env.BREVO_API_KEY || "";
  const bridge = env.MERCHANT_AUTH_BRIDGE_SECRET || "";
  const origin = new URL(env.MERCHANT_DASHBOARD_ORIGIN || "");
  if (
    env.MERCHANT_AUTH_SECURITY_ENABLED !== "true" ||
    !key ||
    /[\r\n]/.test(key) ||
    bridge.length < 32 ||
    bridge.length > 256 ||
    /[^A-Za-z0-9_-]/.test(bridge) ||
    [env.JWT_SECRET, env.COOKIE_SECRET, key].includes(bridge) ||
    !env.REDIS_URL ||
    env.MERCHANT_DASHBOARD_ORIGIN !== origin.origin ||
    origin.protocol !== "https:" ||
    origin.username ||
    origin.password ||
    origin.pathname !== "/" ||
    origin.search ||
    origin.hash
  )
    throw Error("Merchant email configuration invalid");
  const from = env.MERCHANT_EMAIL_FROM || "no-reply@webkmt.com";
  if (!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(from) || from.length > 254)
    throw Error("Invalid sender");
  return { key, bridge, origin: origin.origin, from };
}
export function assertMerchantEmailBridge(value: unknown) {
  const { bridge } = merchantEmailConfiguration();
  if (typeof value !== "string" || value.length > 256) throw Error("Forbidden");
  const a = Buffer.from(value),
    b = Buffer.from(bridge);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw Error("Forbidden");
}
export function merchantEmail(value: unknown) {
  if (typeof value !== "string") throw Error("Invalid email");
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(email))
    throw Error("Invalid email");
  return email;
}
export function merchantPassword(value: unknown) {
  if (typeof value !== "string" || value.length < 16 || value.length > 128)
    throw Error("Password must have 16–128 characters");
  return value;
}
