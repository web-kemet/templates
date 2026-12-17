/** Public-data validation shared by server/client tests; never accepts amounts from forms. */
export const nativeStripeProviderId = "pp_stripe_stripe";
export function nativeStripeTestRequested(
  env: Record<string, string | undefined>,
) {
  return (
    env.STRIPE_NATIVE_TEST_CHECKOUT_ENABLED === "true" ||
    env.MERCHANT_TEST_CHECKOUT_ENABLED === "true"
  );
}
export function parseNativeStripeSetup(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  return value.enabled === true &&
    value.mode === "test" &&
    value.provider_id === nativeStripeProviderId &&
    typeof value.publishable_key === "string" &&
    /^pk_test_[A-Za-z0-9]+$/.test(value.publishable_key)
    ? {
        providerId: nativeStripeProviderId,
        publishableKey: value.publishable_key,
      }
    : null;
}
export type NativeStripeSession = {
  id: string;
  provider_id: string;
  status: string;
  amount: number;
  currency_code: string;
  data?: { id?: unknown; client_secret?: unknown };
};
export function nativeStripeSessionSecret(
  session: NativeStripeSession,
  total: number,
  currency: string,
) {
  if (
    !session ||
    session.provider_id !== nativeStripeProviderId ||
    !/^payses_[A-Za-z0-9]+$/.test(session.id) ||
    session.status !== "pending" ||
    !Number.isFinite(total) ||
    total <= 0 ||
    session.amount !== total ||
    session.currency_code !== currency ||
    typeof session.data?.id !== "string" ||
    !/^pi_[A-Za-z0-9]+$/.test(session.data.id) ||
    typeof session.data.client_secret !== "string" ||
    !session.data.client_secret.startsWith(session.data.id + "_secret_") ||
    !/^pi_[A-Za-z0-9]+_secret_[A-Za-z0-9]+$/.test(session.data.client_secret)
  )
    return null;
  return session.data.client_secret;
}
export type NativeStripeReceipt = {
  display_id: number;
  total: number;
  currency_code: string;
};
export function parseNativeStripeCompletion(
  raw: unknown,
): NativeStripeReceipt | null {
  if (!raw || typeof raw !== "object") return null;
  const result = raw as { type?: unknown; order?: Record<string, unknown> };
  const order = result.order;
  if (
    result.type !== "order" ||
    !order ||
    !Number.isSafeInteger(order.display_id) ||
    Number(order.display_id) <= 0 ||
    typeof order.total !== "number" ||
    !Number.isFinite(order.total) ||
    order.total <= 0 ||
    typeof order.currency_code !== "string" ||
    !/^[a-z]{3}$/.test(order.currency_code)
  )
    return null;
  return {
    display_id: Number(order.display_id),
    total: order.total,
    currency_code: order.currency_code,
  };
}
