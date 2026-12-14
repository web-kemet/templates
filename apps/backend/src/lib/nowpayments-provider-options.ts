import NowpaymentsProvider from "../modules/nowpayments/service";
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { ledger } from "./payment-ledger";
/** Shared server-only contract for future provider registration and fresh verification. */
export function nowpaymentsProviderOptions(
  env: NodeJS.ProcessEnv = process.env,
) {
  const required = (key: string) => {
    const value = env[key];
    if (!value) throw Error(`Missing NOWPayments configuration: ${key}`);
    return value;
  };
  return {
    apiKey: required("NOWPAYMENTS_API_KEY"),
    accountHash: required("NOWPAYMENTS_ACCOUNT_HASH"),
    bindingSecret: required("NOWPAYMENTS_BINDING_SECRET"),
    ipnCallbackUrl: required("NOWPAYMENTS_IPN_URL"),
    successUrl: required("NOWPAYMENTS_SUCCESS_URL"),
    cancelUrl: required("NOWPAYMENTS_CANCEL_URL"),
    payCurrency: required("NOWPAYMENTS_PAY_CURRENCY"),
    fiatCurrencies: required("NOWPAYMENTS_FIAT_CURRENCIES")
      .split(",")
      .map((v) => v.trim()),
  };
}
export function freshNowpaymentsVerifier(scope: MedusaContainer) {
  return new NowpaymentsProvider(
    { paymentLedger: ledger(scope), locking: scope.resolve(Modules.LOCKING) },
    nowpaymentsProviderOptions(),
  );
}
