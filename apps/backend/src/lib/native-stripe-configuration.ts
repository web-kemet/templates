/** Isolated native reference flow. Live-mode activation is deliberately unsupported. */
export function nativeStripeTestConfiguration(
  env: NodeJS.ProcessEnv = process.env,
) {
  const enabled = env.STRIPE_NATIVE_TEST_CHECKOUT_ENABLED;
  if (enabled && !["true", "false"].includes(enabled))
    throw Error("Invalid native Stripe test checkout flag");
  if (enabled !== "true") return { enabled: false as const };
  if (
    !/^sk_test_[A-Za-z0-9]+$/.test(env.STRIPE_API_KEY || "") ||
    !/^pk_test_[A-Za-z0-9]+$/.test(env.STRIPE_PUBLISHABLE_KEY || "") ||
    !/^whsec_[A-Za-z0-9]+$/.test(env.STRIPE_WEBHOOK_SECRET || "")
  )
    throw Error("Native Stripe checkout requires matching test configuration");
  return {
    enabled: true as const,
    mode: "test" as const,
    provider_id: "pp_stripe_stripe" as const,
    publishable_key: env.STRIPE_PUBLISHABLE_KEY!,
  };
}
