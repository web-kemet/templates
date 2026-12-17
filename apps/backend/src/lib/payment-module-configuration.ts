import { merchantCheckoutInstallation } from "./payment-connection/merchant-checkout";
import { nativeIyzicoTestConfiguration } from "./native-iyzico-configuration";
import { nativeMoyasarTestConfiguration } from "./native-moyasar-configuration";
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
  if (env.MERCHANT_TEST_CHECKOUT_ENABLED === "true") {
    merchantCheckoutInstallation(env);
    if (
      env.STRIPE_API_KEY ||
      [
        "STRIPE_NATIVE_TEST_CHECKOUT_ENABLED",
        "MOYASAR_NATIVE_TEST_CHECKOUT_ENABLED",
        "IYZICO_NATIVE_TEST_CHECKOUT_ENABLED",
      ].some((key) => env[key] === "true")
    )
      throw Error(
        "Merchant checkout cannot fall back to deployment gateway credentials",
      );
    return [
      {
        resolve: "@medusajs/medusa/payment",
        dependencies: ["gatewaySettings", "paymentLedger", "locking"],
        options: {
          providers: [
            "stripe",
            "iyzico",
            "moyasar",
            ...(env.NOWPAYMENTS_MERCHANT_CHECKOUT_ENABLED === "true"
              ? ["nowpayments"]
              : []),
          ].map((gateway) => ({
            resolve: `./src/modules/merchant-payments/${gateway}`,
            id: gateway,
            options: {},
          })),
        },
      },
    ];
  }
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
  const iyzico = nativeIyzicoTestConfiguration(env);
  if (iyzico.enabled)
    providers.push({
      resolve: "./src/modules/iyzico",
      id: "iyzico",
      options: iyzico.options,
    });
  const moyasar = nativeMoyasarTestConfiguration(env);
  if (moyasar.enabled)
    providers.push({
      resolve: "./src/modules/moyasar",
      id: "moyasar",
      options: {
        secretKey: env.MOYASAR_SECRET_KEY!,
        publishableKey: env.MOYASAR_PUBLISHABLE_KEY!,
        bindingSecret: env.MOYASAR_BINDING_SECRET!,
        webhookSecret: env.MOYASAR_WEBHOOK_SECRET!,
        callbackUrl: moyasar.callback_url,
        capture: false,
        methods: ["creditcard", "stcpay"],
      },
    });
  const crypto =
    checkoutCoordinationReleaseAccepted &&
    env.NOWPAYMENTS_CHECKOUT_COORDINATION_ENABLED === "true";
  if (crypto) providers.push(nowpaymentsProviderDescriptor(env));
  if (!providers.length) return [];
  return [
    {
      resolve: "@medusajs/medusa/payment",
      ...(crypto
        ? { dependencies: ["paymentLedger", Modules.LOCKING] }
        : iyzico.enabled
          ? { dependencies: ["paymentLedger"] }
          : {}),
      options: { providers },
    },
  ];
}
