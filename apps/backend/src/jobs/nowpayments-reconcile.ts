import {
  merchantNowpaymentsInstalled,
  nowpaymentsPinnedCredentials,
} from "../lib/payment-connection/nowpayments-activation";
import type { MedusaContainer } from "@medusajs/framework/types";
import { NowpaymentsClient } from "../integrations/nowpayments/client";
import { reconcileNowpaymentsInbox } from "../lib/nowpayments-reconciliation";

export default async function nowpaymentsReconcile(scope: MedusaContainer) {
  if (merchantNowpaymentsInstalled()) {
    return reconcileNowpaymentsInbox(
      scope,
      {
        payment: async () => {
          throw Error("Pinned client required");
        },
      },
      "0".repeat(64),
      async (session) => {
        const pin = await nowpaymentsPinnedCredentials(scope, session);
        return {
          accountHash: pin.options.accountHash,
          client: new NowpaymentsClient({ ...pin.options, apiKey: pin.apiKey }),
        };
      },
    );
  }
  if (process.env.NOWPAYMENTS_RECONCILIATION_ENABLED !== "true") return;
  if (!process.env.REDIS_URL)
    throw new Error(
      "Crypto reconciliation requires configured shared Redis locking",
    );
  const required = (name: string) => {
    const value = process.env[name];
    if (!value)
      throw new Error(`Missing crypto reconciliation configuration: ${name}`);
    return value;
  };
  const client = new NowpaymentsClient({
    apiKey: required("NOWPAYMENTS_API_KEY"),
    ipnCallbackUrl: required("NOWPAYMENTS_IPN_URL"),
    successUrl: required("NOWPAYMENTS_SUCCESS_URL"),
    cancelUrl: required("NOWPAYMENTS_CANCEL_URL"),
  });
  await reconcileNowpaymentsInbox(
    scope,
    client,
    required("NOWPAYMENTS_ACCOUNT_HASH"),
  );
}
export const config = { name: "nowpayments-reconcile", schedule: "* * * * *" };
