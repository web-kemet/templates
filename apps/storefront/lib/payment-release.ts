/** Shared by Next startup/build and server-only checkout code. Never an env-only switch. */
export const storefrontPaymentReleaseAccepted: boolean = false;
export function assertStorefrontPaymentRelease(
  env: NodeJS.ProcessEnv = process.env,
) {
  if (
    Object.keys(env).some(
      (k) => k.startsWith("NEXT_PUBLIC_NOWPAYMENTS_") && env[k],
    ) ||
    [
      "NOWPAYMENTS_API_KEY",
      "NOWPAYMENTS_IPN_SECRET",
      "NOWPAYMENTS_BINDING_SECRET",
    ].some((k) => env[k])
  )
    throw Error(
      "Provider secrets/public payment configuration are not allowed in the storefront environment",
    );
  if (["STRIPE_API_KEY", "STRIPE_WEBHOOK_SECRET"].some((key) => env[key]))
    throw Error(
      "Stripe secret credentials belong only in the backend environment",
    );
  if (
    [
      "MOYASAR_SECRET_KEY",
      "MOYASAR_WEBHOOK_SECRET",
      "MOYASAR_BINDING_SECRET",
    ].some((key) => env[key])
  )
    throw Error("Moyasar secrets belong only in backend environment");
  if (
    ["IYZICO_API_KEY", "IYZICO_SECRET_KEY", "IYZICO_BINDING_SECRET"].some(
      (key) => env[key],
    )
  )
    throw Error("iyzico API credentials belong only in backend environment");
  if (
    env.NOWPAYMENTS_MERCHANT_CHECKOUT_ENABLED &&
    !["true", "false"].includes(env.NOWPAYMENTS_MERCHANT_CHECKOUT_ENABLED)
  )
    throw Error("Invalid merchant crypto flag");
  if (
    env.NOWPAYMENTS_MERCHANT_CHECKOUT_ENABLED === "true" &&
    (env.MERCHANT_TEST_CHECKOUT_ENABLED !== "true" ||
      env.PAYMENT_CHECKOUT_STAGE !== "isolated-staging")
  )
    throw Error(
      "Crypto checkout requires explicit isolated staging installation",
    );
  const merchantFlag = env.MERCHANT_TEST_CHECKOUT_ENABLED;
  if (merchantFlag && !["true", "false"].includes(merchantFlag))
    throw Error("Invalid merchant checkout flag");
  if (
    merchantFlag === "true" &&
    ((env.PAYMENT_CHECKOUT_BRIDGE_SECRET || "").length < 32 ||
      !["x-real-ip", "cf-connecting-ip"].includes(
        env.IYZICO_TRUSTED_IP_HEADER || "",
      ))
  )
    throw Error(
      "Merchant checkout requires shared server bridge and trusted ingress IP configuration",
    );
  const iyzicoFlag = env.IYZICO_NATIVE_TEST_CHECKOUT_ENABLED;
  if (iyzicoFlag && !["true", "false"].includes(iyzicoFlag))
    throw Error("Invalid native iyzico test checkout flag");
  if (
    iyzicoFlag === "true" &&
    ((env.IYZICO_CHECKOUT_BRIDGE_SECRET || "").length < 32 ||
      !["x-real-ip", "cf-connecting-ip"].includes(
        env.IYZICO_TRUSTED_IP_HEADER || "",
      ))
  )
    throw Error(
      "iyzico test checkout requires server bridge and explicitly trusted client-IP header",
    );
  const moyasarFlag = env.MOYASAR_NATIVE_TEST_CHECKOUT_ENABLED;
  if (moyasarFlag && !["true", "false"].includes(moyasarFlag))
    throw Error("Invalid native Moyasar test checkout flag");
  const stripeFlag = env.STRIPE_NATIVE_TEST_CHECKOUT_ENABLED;
  if (stripeFlag && !["true", "false"].includes(stripeFlag))
    throw Error("Invalid native Stripe test checkout flag");
  const value = env.NOWPAYMENTS_STOREFRONT_ENABLED;
  if (value !== undefined && value !== "" && !["true", "false"].includes(value))
    throw Error("Invalid NOWPayments storefront flag");
  if (value === "true" && !storefrontPaymentReleaseAccepted)
    throw Error(
      "NOWPayments storefront activation is blocked by the source release gate",
    );
}
