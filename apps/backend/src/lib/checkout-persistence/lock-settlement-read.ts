import { createHash } from "node:crypto";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import {
  canonicalCryptoAmount,
  compareCryptoAmounts,
} from "../../integrations/nowpayments/settlement";
import { checkoutFiatMinorUnits } from "./fiat-amount";
import { lockAdmissionConnectionVersion } from "./connection-version";
import {
  assertInternalVersionedSettlementRead,
  type VersionedAdmissionSettlementResult,
} from "./versioned-settlement";

type Evidence = Extract<
  VersionedAdmissionSettlementResult,
  { status: "verified" }
>["evidence"];
/** Must come from a trusted, authenticated frozen-cart capture, never request totals. */
export type LockedSettlementContext = {
  installation_id: string;
  cart_id: string;
  session_id: string;
  provider_id: string;
  quote_hash: string;
  snapshot_hash: string;
  pricing_snapshot_hash: string;
  account_hash: string;
  amount: unknown;
  currency: string;
};
const digest = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
function reject(): never {
  throw Error("Settlement admission evidence unavailable or changed");
}
/**
 * Internal validation primitive, NOT an order dispatcher/durable admission implementation.
 * Lock order: connection, credential metadata, checkout guard, binding TABLE SHARE, attempt,
 * binding rows. The global table lock deliberately prevents phantom extra bindings during
 * the caller's transaction. Its contention/compatibility is not production accepted yet.
 * Caller must set lock_timeout and keep network I/O outside this critical section.
 *
 * Locks survive until caller commit/rollback; no lease, implicit retry, writes, network or
 * credential decryption. This does not freeze/validate the native cart, native payment graph,
 * inventory or order links; context provenance and unique durable admission remain required.
 */
export async function lockSettlementReadForAdmission(
  trx: Knex.Transaction,
  input: LockedSettlementContext,
  evidence: Evidence,
): Promise<void> {
  const context = Object.freeze({ ...input });
  assertInternalVersionedSettlementRead(evidence);
  if (
    trx?.isTransaction !== true ||
    !context ||
    !/^cart_[A-Za-z0-9]+$/.test(context.cart_id) ||
    !/^payses_[A-Za-z0-9]+$/.test(context.session_id) ||
    !/^pp_nowpayments_[A-Za-z0-9_-]+$/.test(context.provider_id) ||
    ![
      context.quote_hash,
      context.snapshot_hash,
      context.pricing_snapshot_hash,
      context.account_hash,
    ].every((v) => typeof v === "string" && /^[a-f0-9]{64}$/.test(v))
  )
    reject();
  const e = evidence.settlement;
  const minor = checkoutFiatMinorUnits(context.amount, context.currency);
  if (
    evidence.schema !== "nowpayments-versioned-settlement-read-v1" ||
    e.schema !== "nowpayments-settlement-read-v1" ||
    e.policy !== "exact-finished-v1" ||
    minor === null ||
    minor === "0" ||
    e.amount_minor !== minor ||
    e.currency !== context.currency ||
    e.session_id !== context.session_id ||
    e.account_hash !== context.account_hash ||
    e.quote_hash !== context.quote_hash ||
    canonicalCryptoAmount(e.pay_amount) !== e.pay_amount ||
    canonicalCryptoAmount(e.actually_paid) !== e.actually_paid ||
    compareCryptoAmounts(e.pay_amount, "0") !== 1 ||
    compareCryptoAmounts(e.pay_amount, e.actually_paid) !== 0
  )
    reject();
  const invoicePin = await trx("gateway_invoice_configuration")
    .where({ session_id: context.session_id })
    .first();
  if (
    invoicePin &&
    (invoicePin.amount_minor !== minor ||
      invoicePin.currency !== context.currency ||
      invoicePin.account_hash !== context.account_hash ||
      e.request_hash !==
        digest([
          context.account_hash,
          context.session_id,
          minor,
          context.currency,
          invoicePin.configuration.payCurrency,
          invoicePin.configuration_hash,
        ]))
  )
    reject();
  await lockAdmissionConnectionVersion(
    trx,
    context.installation_id,
    evidence.connection,
    invoicePin ? context.session_id : undefined,
  );
  const checkout = await trx("gateway_checkout")
    .select(
      "id",
      "cart_id",
      "deleted_at",
      "state",
      "session_id",
      "provider_id",
      "snapshot_hash",
      "pricing_snapshot_hash",
    )
    .where({ cart_id: context.cart_id })
    .forUpdate()
    .first();
  if (
    !checkout ||
    checkout.deleted_at ||
    checkout.state !== "ready" ||
    checkout.session_id !== context.session_id ||
    checkout.provider_id !== context.provider_id ||
    checkout.snapshot_hash !== context.snapshot_hash ||
    checkout.pricing_snapshot_hash !== context.pricing_snapshot_hash
  )
    reject();
  // Row locks alone do not stop another payment being inserted for the same attempt.
  // SHARE conflicts with INSERT/UPDATE/DELETE/TRUNCATE, including noncooperating writers.
  await trx.raw('lock table "gateway_payment_binding" in share mode');
  const attempt = await trx("gateway_attempt")
    .select(
      "id",
      "deleted_at",
      "state",
      "session_key",
      "session_id",
      "provider",
      "reference",
      "invoice_id",
      "account_hash",
      "request_hash",
      "amount_minor",
      "currency",
      "pay_currency",
    )
    .where({ id: e.attempt_id })
    .forUpdate()
    .first();
  const sessionKey = digest(["nowpayments", context.session_id]);
  if (
    !attempt ||
    attempt.deleted_at ||
    attempt.state !== "ready" ||
    attempt.id !== `gat_${sessionKey}` ||
    attempt.session_key !== sessionKey ||
    attempt.session_id !== context.session_id ||
    attempt.provider !== "nowpayments" ||
    attempt.reference !== `np_${sessionKey}` ||
    attempt.reference !== e.reference ||
    attempt.invoice_id !== e.invoice_id ||
    attempt.account_hash !== context.account_hash ||
    attempt.request_hash !== e.request_hash ||
    attempt.amount_minor !== minor ||
    attempt.currency !== context.currency ||
    attempt.pay_currency !== e.pay_currency
  )
    reject();
  const bindings = await trx("gateway_payment_binding")
    .select(
      "id",
      "attempt_id",
      "payment_key",
      "account_hash",
      "payment_id",
      "deleted_at",
    )
    .where({ attempt_id: e.attempt_id })
    .orderBy("id")
    .limit(2)
    .forUpdate();
  const paymentKey = digest([
    "nowpayments",
    context.account_hash,
    e.payment_id,
  ]);
  if (
    bindings.length !== 1 ||
    bindings[0].deleted_at ||
    bindings[0].id !== `gpb_${paymentKey}` ||
    bindings[0].payment_key !== paymentKey ||
    bindings[0].account_hash !== context.account_hash ||
    bindings[0].payment_id !== e.payment_id
  )
    reject();
  // Check AFTER acquiring potentially waiting locks. Waiting does not extend freshness.
  const { rows } = await trx.raw(
    "select floor(extract(epoch from clock_timestamp())*1000)::float8 as now",
  );
  const now = rows[0]?.now;
  if (
    !Number.isSafeInteger(now) ||
    !Number.isSafeInteger(e.read_started_at) ||
    !Number.isSafeInteger(e.verified_at) ||
    e.read_started_at > e.verified_at ||
    e.verified_at > now ||
    now - e.read_started_at > 30000
  )
    reject();
}
