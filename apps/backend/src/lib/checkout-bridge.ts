import { checkoutBridgeSecret } from "./checkout-bridge-configuration";
import { timingSafeEqual } from "node:crypto";
export function checkoutBridgeAuthenticated(value: unknown) {
  let secret: string;
  try {
    secret = checkoutBridgeSecret(
      process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true"
        ? "PAYMENT_CHECKOUT_BRIDGE_SECRET"
        : "NOWPAYMENTS_CHECKOUT_BRIDGE_SECRET",
    );
  } catch {
    return false;
  }
  return Boolean(
    secret &&
    secret.length >= 32 &&
    typeof value === "string" &&
    Buffer.byteLength(secret) === Buffer.byteLength(value) &&
    timingSafeEqual(Buffer.from(secret), Buffer.from(value)),
  );
}
