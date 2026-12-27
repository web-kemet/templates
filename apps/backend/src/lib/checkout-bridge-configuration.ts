/** Internal checkout capability, independent of merchant credentials and auth/session keys. */
export function checkoutBridgeSecret(
  name: "PAYMENT_CHECKOUT_BRIDGE_SECRET" | "NOWPAYMENTS_CHECKOUT_BRIDGE_SECRET",
  env: NodeJS.ProcessEnv = process.env,
) {
  const value = env[name] || "";
  if (
    !/^[A-Za-z0-9_-]{32,256}$/.test(value) ||
    [
      env.JWT_SECRET,
      env.COOKIE_SECRET,
      env.AUTH_RATE_LIMIT_SECRET,
      env.MERCHANT_AUTH_BRIDGE_SECRET,
      env.CUSTOMER_AUTH_BRIDGE_SECRET,
    ].some((secret) => secret && secret === value) ||
    (env.NODE_ENV === "production" &&
      (value.length < 43 ||
        new Set(value).size < 8 ||
        /placeholder|change.?me|compile|example/i.test(value)))
  )
    throw Error("Independent checkout bridge configuration required");
  return value;
}
