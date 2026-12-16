/**
 * Internal read evidence returned only after a fresh provider GET and ownership checks.
 * This is NOT a bearer token, durable admission, or proof of a database transaction.
 * Never accept a serialized copy from a request/callback as authorization. Production
 * admission must recheck durable identity/configuration and quote binding under its locks.
 * Credential-version/configuration-revision binding is not yet represented by this type.
 */
export type FreshNowpaymentsSettlement = Readonly<{
  schema: "nowpayments-settlement-read-v1";
  policy: "exact-finished-v1";
  quote_hash: string;
  account_hash: string;
  attempt_id: string;
  request_hash: string;
  session_id: string;
  invoice_id: string;
  payment_id: string;
  reference: string;
  currency: string;
  amount_minor: string;
  pay_currency: string;
  pay_amount: string;
  actually_paid: string;
  read_started_at: number;
  verified_at: number;
}>;
export type AdmissionSettlementResult =
  | { status: "verified"; evidence: FreshNowpaymentsSettlement }
  | { status: "pending" | "review"; evidence: null };
