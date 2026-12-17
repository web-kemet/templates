"use server";
import { store } from "./commerce";
import {
  prepareNativeCheckout,
  finishNativeCheckout,
  type NativeFinishState,
} from "./native-checkout-session";
import {
  nativeStripeProviderId,
  nativeStripeTestRequested,
  parseNativeStripeSetup,
  nativeStripeSessionSecret,
} from "./native-stripe-policy";
export type NativeStripeStartState = {
  status?: "ready" | "disabled" | "delivery" | "review";
  clientSecret?: string;
  publishableKey?: string;
};
async function config() {
  if (!nativeStripeTestRequested(process.env)) return null;
  return parseNativeStripeSetup(
    await store<unknown>("/stripe-checkout/config"),
  );
}
export async function startNativeStripe(
  _previous: NativeStripeStartState,
  form: FormData,
): Promise<NativeStripeStartState> {
  try {
    const setup = await config();
    if (!setup) return { status: "disabled" };
    const prepared = await prepareNativeCheckout(form, nativeStripeProviderId);
    if (prepared.status !== "ready") return prepared;
    const secret = nativeStripeSessionSecret(
      prepared.session,
      prepared.total,
      prepared.currency,
    );
    return secret
      ? {
          status: "ready",
          clientSecret: secret,
          publishableKey: setup.publishableKey,
        }
      : { status: "review" };
  } catch {
    return { status: "review" };
  }
}
export type NativeStripeFinishState = NativeFinishState;
export async function completeNativeStripe(): Promise<NativeStripeFinishState> {
  try {
    return (await config())
      ? finishNativeCheckout(nativeStripeProviderId)
      : { status: "unavailable" };
  } catch {
    return { status: "pending" };
  }
}
