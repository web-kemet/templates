import { compareCryptoAmounts } from "../../integrations/nowpayments/settlement";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { checkoutFiatAmountsEqual } from "./fiat-amount";
import {
  assertInternalSettlementSessionData,
  type VersionedAdmissionSettlementResult,
} from "./versioned-settlement";
import type { LockedSettlementContext } from "./lock-settlement-read";
type Evidence = Extract<
  VersionedAdmissionSettlementResult,
  { status: "verified" }
>["evidence"];
function reject(): never {
  throw Error("Native payment obligation unavailable or changed");
}
function amountMatches(
  row: Record<string, any>,
  context: LockedSettlementContext,
) {
  const raw = row.raw_amount;
  return (
    checkoutFiatAmountsEqual(
      row.amount,
      row.currency_code,
      context.amount,
      context.currency,
    ) &&
    raw &&
    checkoutFiatAmountsEqual(
      raw.value,
      row.currency_code,
      row.amount,
      row.currency_code,
    )
  );
}
/**
 * Initial pre-native-payment admission ONLY: no existing payment/capture/refund is adopted.
 * Global SHARE locks protect graph reads against child/reassignment/phantom writes until
 * caller commit. This is not a durable native payment freeze, production lock-performance
 * acceptance or a native authorization/capture transition policy. No network or DML.
 */
export async function lockNativePaymentObligation(
  trx: Knex.Transaction,
  context: LockedSettlementContext,
  evidence: Evidence,
): Promise<void> {
  if (
    trx?.isTransaction !== true ||
    !/^cart_[A-Za-z0-9]+$/.test(context.cart_id)
  )
    reject();
  const isolation = await trx.raw(
    "select current_setting('transaction_isolation') as isolation",
  );
  if (isolation.rows[0]?.isolation !== "read committed") reject();
  await trx.raw(
    "lock table cart_payment_collection, payment_collection, payment_session, payment, capture, refund in share mode",
  );
  // All-history cardinality: soft deletion does not prove old external obligations expired.
  const links = await trx("cart_payment_collection")
    .where({ cart_id: context.cart_id })
    .limit(2);
  if (links.length !== 1 || links[0].deleted_at) reject();
  const owners = await trx("cart_payment_collection")
    .where({ payment_collection_id: links[0].payment_collection_id })
    .limit(2);
  if (
    owners.length !== 1 ||
    owners[0].cart_id !== context.cart_id ||
    owners[0].deleted_at
  )
    reject();
  const collection = await trx("payment_collection")
    .where({ id: links[0].payment_collection_id })
    .first();
  if (
    !collection ||
    collection.deleted_at ||
    collection.completed_at ||
    !amountMatches(collection, context)
  )
    reject();
  if (collection.status !== "not_paid") reject();
  for (const field of [
    "authorized_amount",
    "captured_amount",
    "refunded_amount",
  ]) {
    const scalar = collection[field],
      raw = collection[`raw_${field}`];
    if (
      scalar !== null &&
      scalar !== undefined &&
      compareCryptoAmounts(
        typeof scalar === "number" ? String(scalar) : scalar,
        "0",
      ) !== 0
    )
      reject();
    if (
      raw !== null &&
      raw !== undefined &&
      compareCryptoAmounts(
        typeof raw.value === "number" ? String(raw.value) : raw.value,
        "0",
      ) !== 0
    )
      reject();
  }
  const sessions = await trx("payment_session")
    .where({ payment_collection_id: collection.id })
    .limit(2);
  const session = sessions[0];
  if (
    sessions.length !== 1 ||
    session.deleted_at ||
    session.id !== context.session_id ||
    session.provider_id !== context.provider_id ||
    session.status !== "pending" ||
    session.authorized_at ||
    !amountMatches(session, context)
  )
    reject();
  assertInternalSettlementSessionData(evidence, session.data);
  // A session moved to another collection must not leave payment effects invisible to
  // collection-only queries. Check BOTH ownership paths, including soft-deleted history.
  const payments = await trx("payment")
    .where({ payment_collection_id: collection.id })
    .orWhere({ payment_session_id: session.id })
    .select("id")
    .limit(1);
  if (payments.length) reject();
}
