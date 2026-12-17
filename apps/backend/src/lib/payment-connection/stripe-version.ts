import StripeProvider from "@medusajs/payment-stripe/dist/services/stripe-provider";
import type { MedusaContainer } from "@medusajs/framework/types";
import {
  readMerchantGatewayVersion,
  type GatewayEnvironment,
} from "./gateway-drafts";
/**
 * Reuse the official lifecycle without mutating its singleton or replacing methods.
 * Internal construction only: NOT registered/active; the caller must get the version
 * from a trusted persisted session association. New payment admission is separate.
 */
export async function createVersionedStripeProvider(
  scope: MedusaContainer,
  environment: GatewayEnvironment,
  version: string,
  options: { capture: boolean },
  env: NodeJS.ProcessEnv = process.env,
) {
  if (typeof options?.capture !== "boolean")
    throw Error("Stripe capture policy required");
  const credentials = await readMerchantGatewayVersion(
    scope,
    "stripe",
    environment,
    version,
    env,
  );
  return new StripeProvider(
    {},
    {
      apiKey: credentials.secret_key,
      webhookSecret: credentials.webhook_secret,
      capture: options.capture,
      automaticPaymentMethods: true,
    },
  );
}
