import { createHash } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { MedusaError, BigNumber, MathBN } from "@medusajs/framework/utils";
import { ledger } from "./payment-ledger";
import { nowpaymentsFiatPrecision } from "./nowpayments-invoices";
import { verifyNowpaymentsIpn } from "../integrations/nowpayments/ipn";
const statuses = new Set([
  "waiting",
  "confirming",
  "confirmed",
  "sending",
  "partially_paid",
  "finished",
  "failed",
  "refunded",
  "expired",
]);
function hash(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
function reject(message: string): never {
  throw new MedusaError(MedusaError.Types.CONFLICT, message);
}
function remoteId(value: unknown): string {
  if (typeof value === "number" && Number.isSafeInteger(value) && value > 0)
    return String(value);
  if (typeof value === "string" && /^[1-9][0-9]{0,39}$/.test(value))
    return value;
  reject("Invalid crypto resource identity");
}
function observedAmount(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= Number.MAX_SAFE_INTEGER
  )
    return String(value);
  if (
    typeof value === "string" &&
    value.length <= 100 &&
    /^(0|[1-9][0-9]*)(\.[0-9]{1,36})?$/.test(value)
  )
    return value;
  reject("Invalid notification crypto amount");
}
/** Authenticated inbox admission only. Never authorizes payment or completes a cart. */
export async function ingestNowpaymentsNotification(
  scope: MedusaContainer,
  input: {
    payload: unknown;
    signature: unknown;
    secret: string;
    account_hash: string;
  },
) {
  if (!verifyNowpaymentsIpn(input.payload, input.signature, input.secret))
    throw new MedusaError(
      MedusaError.Types.UNAUTHORIZED,
      "Invalid payment notification signature",
    );
  if (!/^[a-f0-9]{64}$/.test(input.account_hash))
    reject("Invalid notification account configuration");
  const body = input.payload as Record<string, unknown>;
  const paymentId = remoteId(body.payment_id);
  const invoiceId = remoteId(body.invoice_id);
  if (
    typeof body.order_id !== "string" ||
    !/^np_[a-f0-9]{64}$/.test(body.order_id) ||
    typeof body.payment_status !== "string" ||
    !statuses.has(body.payment_status) ||
    typeof body.price_currency !== "string" ||
    typeof body.pay_currency !== "string" ||
    !/^[a-z0-9_]{1,40}$/.test(body.pay_currency)
  )
    reject("Invalid payment notification fields");
  const service = ledger(scope);
  const [attempt] = await service.listGatewayAttempts(
    { reference: body.order_id },
    { take: 1 },
  );
  // Unknown/in-flight creations must retry/reconcile, not lose a notification with a 200.
  if (
    !attempt ||
    attempt.provider !== "nowpayments" ||
    attempt.state !== "ready" ||
    attempt.account_hash !== input.account_hash ||
    attempt.invoice_id !== invoiceId ||
    attempt.currency !== body.price_currency ||
    attempt.pay_currency !== body.pay_currency
  )
    reject("Notification invoice ownership requires reconciliation");
  const digits = nowpaymentsFiatPrecision[attempt.currency];
  const price =
    typeof body.price_amount === "string" ||
    typeof body.price_amount === "number"
      ? String(body.price_amount)
      : "";
  if (digits === undefined || !/^(0|[1-9][0-9]*)(\.[0-9]{1,3})?$/.test(price))
    reject("Invalid notification fiat price");
  const minor = new BigNumber(MathBN.mult(price, 10 ** digits)).numeric;
  if (
    !Number.isSafeInteger(minor) ||
    minor <= 0 ||
    String(minor) !== attempt.amount_minor
  )
    reject("Notification price mismatch");
  const normalizedPrice = new BigNumber(
    MathBN.div(attempt.amount_minor, 10 ** digits),
  ).toString();
  const paymentKey = hash(["nowpayments", input.account_hash, paymentId]);
  const bindingId = `gpb_${paymentKey}`;
  try {
    await service.createGatewayPaymentBindings({
      id: bindingId,
      payment_key: paymentKey,
      attempt_id: attempt.id,
      payment_id: paymentId,
      account_hash: input.account_hash,
    });
  } catch (error) {
    const [binding] = await service.listGatewayPaymentBindings(
      { id: bindingId },
      { take: 1 },
    );
    if (!binding) throw error;
    if (
      binding.attempt_id !== attempt.id ||
      binding.payment_id !== paymentId ||
      binding.account_hash !== input.account_hash
    )
      reject("Provider payment already belongs to a different invoice");
  }
  // Content-addressed semantic event because IPN does not promise a distinct event ID.
  // Status/price/network changes create new observations; order is not inferred.
  const observationAmounts = [
    body.pay_amount,
    body.actually_paid,
    body.outcome_amount,
  ].map(observedAmount);
  const payloadHash = hash([
    observationAmounts,
    attempt.id,
    input.account_hash,
    paymentId,
    invoiceId,
    body.payment_status,
    normalizedPrice,
    body.price_currency,
    body.pay_currency,
  ]);
  const id = `gn_${payloadHash}`;
  try {
    await service.createGatewayNotifications({
      id,
      event_key: payloadHash,
      binding_id: bindingId,
      attempt_id: attempt.id,
      payment_status: body.payment_status,
      price_amount: normalizedPrice,
      price_currency: body.price_currency,
      pay_currency: body.pay_currency,
      payload_hash: payloadHash,
      state: "pending",
    });
  } catch (error) {
    const [existing] = await service.listGatewayNotifications(
      { id },
      { take: 1 },
    );
    if (!existing) throw error;
    if (
      existing.payload_hash !== payloadHash ||
      existing.binding_id !== bindingId ||
      existing.attempt_id !== attempt.id
    )
      reject("Notification identity conflict");
  }
  return { received: true as const, processing: "pending" as const };
}
