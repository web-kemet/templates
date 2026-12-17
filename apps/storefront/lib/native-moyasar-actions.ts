"use server";
import { store, currentCartId } from "./commerce";
import {
  prepareNativeCheckout,
  finishNativeCheckout,
  type NativeFinishState,
} from "./native-checkout-session";
import {
  nativeMoyasarProviderId,
  nativeMoyasarTestRequested,
  parseNativeMoyasarSetup,
  nativeMoyasarFormSession,
  type MoyasarFormSession,
} from "./native-moyasar-policy";
export type NativeMoyasarStartState = {
  status?: "ready" | "disabled" | "delivery" | "review";
  session?: MoyasarFormSession;
};
async function config() {
  if (!nativeMoyasarTestRequested(process.env)) return null;
  return parseNativeMoyasarSetup(
    await store<unknown>("/moyasar-checkout/config"),
  );
}
export async function startNativeMoyasar(
  _previous: NativeMoyasarStartState,
  form: FormData,
): Promise<NativeMoyasarStartState> {
  try {
    let setup = await config();
    if (!setup) return { status: "disabled" };
    const prepared = await prepareNativeCheckout(form, nativeMoyasarProviderId);
    if (prepared.status !== "ready") return prepared;
    if (process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true") {
      setup = parseNativeMoyasarSetup(
        await store<unknown>(
          "/merchant-checkout/session-config",
          { cart_id: await currentCartId(), gateway: "moyasar" },
          "POST",
        ),
      );
      if (!setup) return { status: "review" };
    }
    const session = nativeMoyasarFormSession(
      prepared.session,
      prepared.total,
      prepared.currency,
      setup,
    );
    return session ? { status: "ready", session } : { status: "review" };
  } catch {
    return { status: "review" };
  }
}
export async function completeNativeMoyasar(): Promise<NativeFinishState> {
  try {
    return process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true" ||
      (await config())
      ? finishNativeCheckout(nativeMoyasarProviderId)
      : { status: "unavailable" };
  } catch {
    return { status: "pending" };
  }
}
