import { merchantNowpaymentsInstalled } from "../../../lib/payment-connection/nowpayments-activation";
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { invoiceRecoveryRevision } from "../../../lib/nowpayments-recovery";
import { ledger } from "../../../lib/payment-ledger";

/** Read-only Medusa admin route. Projections exclude checkout URLs/account hashes/secrets. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  const raw = req.query.offset ?? "0";
  if (
    typeof raw !== "string" ||
    !/^[0-9]{1,6}$/.test(raw) ||
    Number(raw) > 100000
  )
    return res.status(400).json({ message: "Invalid activity offset" });
  const offset = Number(raw);
  const service = ledger(req.scope);
  const [attempts, count] = await service.listAndCountGatewayAttempts(
    {},
    { take: 20, skip: offset, order: { created_at: "DESC", id: "DESC" } },
  );
  const ids = attempts.map((a) => a.id);
  const notifications = ids.length
    ? await service.listGatewayNotifications(
        { attempt_id: ids },
        { take: 101, order: { created_at: "DESC", id: "DESC" } },
      )
    : [];
  const shown = notifications.slice(0, 100);
  const notificationIds = shown.map((n) => n.id);
  const observations = notificationIds.length
    ? await service.listGatewayObservations(
        { notification_id: notificationIds },
        { take: 101, order: { verified_at: "DESC", id: "DESC" } },
      )
    : [];
  res.json({
    merchant_recovery: merchantNowpaymentsInstalled(),
    recovery_available:
      merchantNowpaymentsInstalled() ||
      (process.env.NOWPAYMENTS_RECOVERY_ENABLED === "true" &&
        Boolean(
          process.env.REDIS_URL &&
          process.env.NOWPAYMENTS_ACCOUNT_HASH &&
          process.env.NOWPAYMENTS_API_KEY &&
          process.env.NOWPAYMENTS_IPN_URL &&
          process.env.NOWPAYMENTS_SUCCESS_URL &&
          process.env.NOWPAYMENTS_CANCEL_URL,
        )),
    count,
    offset,
    limit: 20,
    notifications_truncated: notifications.length > 100,
    observations_truncated: observations.length > 100,
    attempts: attempts.map((a) => ({
      id: a.id,
      revision: invoiceRecoveryRevision(a),
      recovered_at: a.recovered_at,
      provider: a.provider,
      reference: a.reference,
      amount_minor: a.amount_minor,
      currency: a.currency,
      pay_currency: a.pay_currency,
      state: a.state,
      created_at: a.created_at,
    })),
    notifications: shown.map((n) => ({
      id: n.id,
      attempt_id: n.attempt_id,
      payment_status: n.payment_status,
      state: n.state,
      attempts: n.attempts,
      // Fixed safe processor codes only; never pass arbitrary stored text through.
      last_code: [
        "fetching",
        "binding_verified",
        "retry_limit",
        "account_mismatch",
        "binding_mismatch",
        "provider_temporarily_unavailable",
        "reconciliation_failed",
      ].includes(n.last_code || "")
        ? n.last_code
        : null,
      next_attempt_at: n.next_attempt_at,
      created_at: n.created_at,
    })),
    observations: observations.slice(0, 100).map((o) => ({
      id: o.id,
      notification_id: o.notification_id,
      payment_status: o.payment_status,
      settlement_decision: [
        "pending",
        "candidate",
        "blocked",
        "needs_review",
      ].includes(o.settlement_decision || "")
        ? o.settlement_decision
        : null,
      settlement_reason: [
        "payment_refunded",
        "payment_failed",
        "payment_expired",
        "partial_payment",
        "awaiting_finished",
        "unsupported_status",
        "invalid_or_missing_amount",
        "underpayment",
        "overpayment",
        "exact_amount_finished",
      ].includes(o.settlement_reason || "")
        ? o.settlement_reason
        : null,
      verified_at: o.verified_at,
    })),
  });
}
