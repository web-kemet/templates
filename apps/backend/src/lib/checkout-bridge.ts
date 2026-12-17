import { timingSafeEqual } from "node:crypto";
export function checkoutBridgeAuthenticated(value: unknown) {
  const secret =
    process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true"
      ? process.env.PAYMENT_CHECKOUT_BRIDGE_SECRET
      : process.env.NOWPAYMENTS_CHECKOUT_BRIDGE_SECRET;
  return Boolean(
    secret &&
    secret.length >= 32 &&
    typeof value === "string" &&
    Buffer.byteLength(secret) === Buffer.byteLength(value) &&
    timingSafeEqual(Buffer.from(secret), Buffer.from(value)),
  );
}
