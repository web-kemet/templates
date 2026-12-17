import { nativeStripeTestConfiguration } from "./native-stripe-configuration";
import { Modules } from "@medusajs/framework/utils";
import {
  checkoutCoordinationReleaseAccepted,
  nowpaymentsConfigurationAudit,
} from "../integrations/nowpayments/configuration";
import { nowpaymentsProviderOptions } from "./nowpayments-provider-options";
/** Pure descriptor construction; does not load/register a provider or contact its API. */
export function nowpaymentsProviderDescriptor(
  env: NodeJS.ProcessEnv = process.env,
) {
  const issues = nowpaymentsConfigurationAudit(env).issues.filter(
    (i) => i.code !== "source_release_gate_closed",
  );
  if (issues.length)
    throw Error(
      "NOWPayments provider configuration requires deployment review",
    );
  const id = env.NOWPAYMENTS_PROVIDER_ID!.slice("pp_nowpayments_".length);
  return {
    resolve: "./src/modules/nowpayments",
    id,
    options: nowpaymentsProviderOptions(env),
  };
}
/** One payment module declaration preserves Stripe while adding explicit custom imports. */
export function paymentModuleConfiguration(
  env: NodeJS.ProcessEnv = process.env,
) {
  const providers: {
    resolve: string;
    id: string;
    options: Record<string, unknown>;
  }[] = [];
  if (env.STRIPE_API_KEY) {
    if (!env.STRIPE_WEBHOOK_SECRET)
      throw Error(
        "Missing required environment variable: STRIPE_WEBHOOK_SECRET",
      );
    providers.push({
      resolve: "@medusajs/payment-stripe",
      id: "stripe",
      options: {
        apiKey: env.STRIPE_API_KEY,
        webhookSecret: env.STRIPE_WEBHOOK_SECRET,
        ...(nativeStripeTestConfiguration(env).enabled
          ? { automaticPaymentMethods: true }
          : {}),
      },
    });
  }
  const crypto =
    checkoutCoordinationReleaseAccepted &&
    env.NOWPAYMENTS_CHECKOUT_COORDINATION_ENABLED === "true";
  if (crypto) providers.push(nowpaymentsProviderDescriptor(env));
  if (!providers.length) return [];
  return [
    {
      resolve: "@medusajs/medusa/payment",
      ...(crypto ? { dependencies: ["paymentLedger", Modules.LOCKING] } : {}),
      options: { providers },
    },
  ];
}
