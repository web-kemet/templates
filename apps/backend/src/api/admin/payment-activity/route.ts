import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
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
    count,
    offset,
    limit: 20,
    notifications_truncated: notifications.length > 100,
    observations_truncated: observations.length > 100,
    attempts: attempts.map((a) => ({
      id: a.id,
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
    observations: observations
      .slice(0, 100)
      .map((o) => ({
        id: o.id,
        notification_id: o.notification_id,
        payment_status: o.payment_status,
        verified_at: o.verified_at,
      })),
  });
}
