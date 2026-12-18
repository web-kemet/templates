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

/** A separate rollout gate: enabling payment receipts must not suddenly email old shipments. */
export function shipmentEmailConfiguration(
  env: NodeJS.ProcessEnv = process.env,
) {
  if (
    env.ORDER_SHIPMENT_EMAIL_ENABLED !== undefined &&
    !["true", "false"].includes(env.ORDER_SHIPMENT_EMAIL_ENABLED)
  )
    throw Error("Invalid shipment email flag");
  if (env.ORDER_SHIPMENT_EMAIL_ENABLED !== "true") return null;
  const config = orderEmailConfiguration(env);
  if (
    !config ||
    env.MERCHANT_MANUAL_DISPATCH_ENABLED !== "true" ||
    env.MERCHANT_ORDER_OPERATIONS_ENABLED !== "true"
  )
    throw Error("Shipment email requires staged manual dispatch");
  const since = env.ORDER_SHIPMENT_EMAIL_START_AT || "";
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(since) ||
    !Number.isFinite(Date.parse(since)) ||
    new Date(since).toISOString() !== since
  )
    throw Error("Explicit shipment email start required");
  return { ...config, since };
}

/** Native captured-card receipts get their own explicit opt-in and cutoff; no historical backfill by default. */
export function nativeEmailConfiguration(env: NodeJS.ProcessEnv = process.env) {
  if (
    env.ORDER_NATIVE_EMAIL_ENABLED !== undefined &&
    !["true", "false"].includes(env.ORDER_NATIVE_EMAIL_ENABLED)
  )
    throw Error("Invalid native receipt flag");
  if (env.ORDER_NATIVE_EMAIL_ENABLED !== "true") return null;
  const config = orderEmailConfiguration(env),
    since = env.ORDER_NATIVE_EMAIL_START_AT || "";
  if (
    !config ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(since) ||
    !Number.isFinite(Date.parse(since)) ||
    new Date(since).toISOString() !== since
  )
    throw Error("Explicit native receipt staging configuration required");
  return { ...config, since };
}

/** Confirmed refund/cancellation notices have their own default-off gate and effect cutoff. */
export function refundEmailConfiguration(env: NodeJS.ProcessEnv = process.env) {
  if (
    env.ORDER_REFUND_EMAIL_ENABLED !== undefined &&
    !["true", "false"].includes(env.ORDER_REFUND_EMAIL_ENABLED)
  )
    throw Error("Invalid refund notice flag");
  if (env.ORDER_REFUND_EMAIL_ENABLED !== "true") return null;
  const config = orderEmailConfiguration(env),
    since = env.ORDER_REFUND_EMAIL_START_AT || "";
  if (
    !config ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(since) ||
    !Number.isFinite(Date.parse(since)) ||
    new Date(since).toISOString() !== since
  )
    throw Error("Explicit refund notice staging configuration required");
  return { ...config, since };
}
