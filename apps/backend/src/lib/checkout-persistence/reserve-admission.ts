import { persistInitialAdmissionFreeze } from "./native-freeze";
import { lockNativePaymentObligation } from "./lock-native-payment";
import { captureNativeCartQuote } from "./capture-native-cart";
import { checkoutFiatAmountsEqual } from "./fiat-amount";
import { createHash } from "node:crypto";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { checkoutOrderQuote, checkoutOrderQuoteHash } from "./order-quote";
import {
  lockSettlementReadForAdmission,
  type LockedSettlementContext,
} from "./lock-settlement-read";
import type { VersionedAdmissionSettlementResult } from "./versioned-settlement";

type Evidence = Extract<
  VersionedAdmissionSettlementResult,
  { status: "verified" }
>["evidence"];
const hash = (v: unknown) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");
/**
 * Reserve immutable accepted evidence in the CALLER'S transaction. No order dispatch,
 * replay/adoption or state transition. Duplicate journal identities reject, even when
 * identical; a future coordinator must inspect durable state rather than replay work.
 *
 * frozenCart is trusted server-side evidence, NOT an HTTP DTO. This helper cannot establish
 * cart ownership or freeze native rows; it is not sufficient to authorize checkout alone.
 * Caller must keep native financial authority frozen and commit all required admission
 * effects together. No route currently calls this; activation remains source-gated.
 */
export async function reserveOrderAdmission(
  trx: Knex.Transaction,
  context: LockedSettlementContext,
  frozenCart: unknown,
  evidence: Evidence,
): Promise<Readonly<{ id: string; state: "reserved" }>> {
  // Snapshot canonical content synchronously before any await. Mutating a caller DTO
  // later cannot change what the journal stores or what its hash represents.
  if (
    !frozenCart ||
    typeof frozenCart !== "object" ||
    Object.getOwnPropertyDescriptor(frozenCart, "id")?.value !== context.cart_id
  )
    throw Error("Order admission quote mismatch");
  const quote = checkoutOrderQuote(frozenCart);
  const quoteHash = checkoutOrderQuoteHash(frozenCart);
  if (
    quoteHash !== context.quote_hash ||
    quote.header.currency_code !== context.currency ||
    quote.totals.total === null
  )
    throw Error("Order admission quote mismatch");
  const lockedContext = Object.freeze({
    ...context,
    amount: quote.totals.total,
  });
  // The caller's claimed amount must also match, not be silently replaced by the quote.
  if (
    !checkoutFiatAmountsEqual(
      context.amount,
      context.currency,
      quote.totals.total,
      quote.header.currency_code,
    )
  )
    throw Error("Order admission quote mismatch");
  await lockSettlementReadForAdmission(trx, lockedContext, evidence);
  const id = `goa_${hash(["nowpayments", lockedContext.installation_id, lockedContext.cart_id])}`;
  const paymentKey = hash([
    "nowpayments",
    evidence.settlement.account_hash,
    evidence.settlement.payment_id,
  ]);
  await trx("gateway_order_admission").insert({
    id,
    cart_id: lockedContext.cart_id,
    session_id: lockedContext.session_id,
    attempt_id: evidence.settlement.attempt_id,
    payment_key: paymentKey,
    credential_version_id: evidence.connection.credential_version_id,
    connection_revision: evidence.connection.revision,
    quote_hash: quoteHash,
    quote: JSON.stringify(quote),
    connection_evidence: JSON.stringify(evidence.connection),
    settlement_evidence: JSON.stringify(evidence.settlement),
    state: "reserved",
  });
  return Object.freeze({ id, state: "reserved" });
}

/**
 * Locked native-capture entry point. Removes reliance on a caller-supplied cart DTO,
 * but still does NOT authenticate the shopper or install a durable native freeze.
 * Table locks remain until caller commit, not until later order dispatch. Therefore
 * this must not be exposed as a checkout endpoint or used alone to authorize work.
 * Global native locks currently precede metadata/ledger locks; full coordinator lock
 * order/deadlock and throughput acceptance remains outstanding. No automatic retry.
 */
export async function reserveCapturedNativeOrderAdmission(
  trx: Knex.Transaction,
  input: LockedSettlementContext,
  evidence: Evidence,
): Promise<Readonly<{ id: string; state: "reserved" }>> {
  const context = Object.freeze({ ...input });
  const captured = await captureNativeCartQuote(trx, context.cart_id);
  await lockNativePaymentObligation(trx, context, evidence);
  const result = await reserveOrderAdmission(
    trx,
    context,
    captured.cart,
    evidence,
  );
  await persistInitialAdmissionFreeze(trx, result.id, context.cart_id);
  return result;
}
