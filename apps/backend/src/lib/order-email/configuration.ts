import { emailProviderConfiguration } from "../email-provider-configuration";
export function orderEmailConfiguration(env: NodeJS.ProcessEnv = process.env) {
  if (
    env.ORDER_EMAIL_ENABLED !== undefined &&
    !["true", "false"].includes(env.ORDER_EMAIL_ENABLED)
  )
    throw Error("Invalid order email flag");
  if (env.ORDER_EMAIL_ENABLED !== "true") return null;
  // Current payment release is staging-only. This flag cannot authorize a production launch.
  if (
    env.PAYMENT_CHECKOUT_STAGE !== "isolated-staging" ||
    env.MERCHANT_TEST_CHECKOUT_ENABLED !== "true"
  )
    throw Error("Order email requires isolated staging");
  const { key, from, provider } = emailProviderConfiguration(env);
  const storeName = env.ORDER_EMAIL_STORE_NAME?.trim() || "";
  const since = env.ORDER_EMAIL_START_AT || "";
  if (
    !key ||
    key.length > 4096 ||
    /[\r\n]/.test(key) ||
    !storeName ||
    storeName.length > 160 ||
    /[\x00-\x1f]/.test(storeName) ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(since) ||
    !Number.isFinite(Date.parse(since)) ||
    new Date(since).toISOString() !== since
  )
    throw Error("Invalid order email configuration");
  return { key, from, provider, storeName, since };
}
