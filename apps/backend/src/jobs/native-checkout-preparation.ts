import { merchantNowpaymentsInstalled } from "../lib/payment-connection/nowpayments-activation";
import type { MedusaContainer } from "@medusajs/framework/types";
import { checkoutCoordinationEnabled } from "../lib/checkout-coordination";
import { runCheckoutPreparation } from "../lib/checkout-persistence/prepare-checkout";

/** Same production-or-isolated-staging gate as HTTP. PostgreSQL claims fence workers. */
export default async function nativeCheckoutPreparation(
  scope: MedusaContainer,
) {
  if (!(checkoutCoordinationEnabled() || merchantNowpaymentsInstalled()))
    return;
  // One bounded-attempt job per tick. No provider call, public notification or fulfillment here.
  try {
    await runCheckoutPreparation(scope);
  } catch {
    // No SQL/provider payloads, receipt data, capabilities or credentials in scheduler errors.
    throw Error("Native checkout preparation unavailable");
  }
}
export const config = {
  name: "native-checkout-preparation",
  schedule: "* * * * *",
};
