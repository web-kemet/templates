import { createHash } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { MedusaError } from "@medusajs/framework/utils";
import type PaymentLedgerService from "../modules/payment-ledger/service";
export function paymentAccountHash(publishableKey: string): string {
  if (!/^pk_(test|live)_[A-Za-z0-9_-]+$/.test(publishableKey))
    throw new Error("Invalid payment account key");
  return createHash("sha256").update(publishableKey).digest("hex");
}
export function ledger(scope: MedusaContainer): PaymentLedgerService {
  return scope.resolve("paymentLedger");
}
function conflict(): never {
  throw new MedusaError(
    MedusaError.Types.CONFLICT,
    "Payment ownership/event conflict; reconciliation required",
  );
}
export type Ownership = {
  session_id: string;
  payment_id: string;
  intent_id: string;
  account_hash: string;
  mode: "test" | "live";
  amount_minor: string;
  currency: string;
};
/** Durable first-writer claim: unique DB indexes arbitrate concurrent callers. */
export async function claimPaymentOwnership(
  scope: MedusaContainer,
  input: Ownership,
) {
  if (
    !/^payses_[A-Za-z0-9]+$/.test(input.session_id) ||
    !/^[A-Za-z0-9_-]{1,160}$/.test(input.payment_id) ||
    !/^[A-Za-z0-9_-]{1,160}$/.test(input.intent_id) ||
    !/^[a-f0-9]{64}$/.test(input.account_hash) ||
    !["test", "live"].includes(input.mode) ||
    !/^[1-9][0-9]*$/.test(input.amount_minor) ||
    !Number.isSafeInteger(Number(input.amount_minor)) ||
    !["SAR", "AED", "BHD", "KWD", "QAR", "USD"].includes(input.currency)
  )
    conflict();
  const service = ledger(scope);
  const id = `pown_${createHash("sha256").update(input.session_id).digest("hex")}`;
  // Explicit fields only; never spread caller JSON into a persistence mutation.
  const value = {
    id,
    session_id: input.session_id,
    payment_id: input.payment_id,
    intent_id: input.intent_id,
    account_hash: input.account_hash,
    mode: input.mode,
    amount_minor: input.amount_minor,
    currency: input.currency,
  };
  try {
    return await service.createPaymentOwnerships(value);
  } catch (error) {
    const [existing] = await service.listPaymentOwnerships({ id }, { take: 1 });
    if (!existing) throw error;
    if (
      Object.keys(value).some(
        (key) =>
          existing[key as keyof typeof existing] !==
          value[key as keyof typeof value],
      )
    )
      conflict();
    return existing;
  }
}
export type InboxEvent = {
  event_id: string;
  ownership_id: string;
  event_type: string;
  payment_status: string;
};
/** Duplicate ID + identical normalized content is harmless; differing content is not. */
export async function recordPaymentEvent(
  scope: MedusaContainer,
  input: InboxEvent,
) {
  if (
    !/^[A-Za-z0-9_-]{1,160}$/.test(input.event_id) ||
    !/^pown_[a-f0-9]{64}$/.test(input.ownership_id) ||
    ![
      "payment_paid",
      "payment_authorized",
      "payment_captured",
      "payment_failed",
      "payment_voided",
      "payment_refunded",
      "payment_expired",
    ].includes(input.event_type) ||
    ![
      "initiated",
      "pending",
      "paid",
      "authorized",
      "captured",
      "failed",
      "voided",
      "refunded",
      "verified",
      "expired",
    ].includes(input.payment_status)
  )
    conflict();
  const service = ledger(scope);
  const fingerprint = createHash("sha256")
    .update(
      JSON.stringify([
        input.event_id,
        input.ownership_id,
        input.event_type,
        input.payment_status,
      ]),
    )
    .digest("hex");
  const id = `pwe_${createHash("sha256").update(input.event_id).digest("hex")}`;
  try {
    return await service.createPaymentWebhookEvents({
      id,
      event_id: input.event_id,
      ownership_id: input.ownership_id,
      event_type: input.event_type,
      payment_status: input.payment_status,
      fingerprint,
      state: "pending",
    });
  } catch (error) {
    const [existing] = await service.listPaymentWebhookEvents(
      { id },
      { take: 1 },
    );
    if (!existing) throw error;
    if (existing.fingerprint !== fingerprint) conflict();
    return existing;
  }
}
