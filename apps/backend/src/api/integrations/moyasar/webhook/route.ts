import {
  moyasarOnboardingInstalled,
  receiveMoyasarChallenge,
} from "../../../../lib/payment-connection/moyasar-onboarding";
import { createHash, timingSafeEqual } from "node:crypto";
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  ledger,
  paymentAccountHash,
  recordPaymentEvent,
} from "../../../../lib/payment-ledger";

const events = new Set([
  "payment_paid",
  "payment_authorized",
  "payment_captured",
  "payment_failed",
  "payment_voided",
  "payment_refunded",
  "payment_expired",
]);
function digest(value: string) {
  return createHash("sha256").update(value).digest();
}
/** Inbox only. Never marks a payment paid, authorizes a cart or creates an order. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (
    (req.body as Record<string, unknown> | undefined)?.type ===
    "webhook_verification"
  ) {
    try {
      if (!moyasarOnboardingInstalled())
        return res.status(503).json({ code: "moyasar_onboarding_disabled" });
      await receiveMoyasarChallenge(req.scope, req.body);
      return res
        .status(202)
        .json({ received: true, action: "confirm_in_provider_dashboard" });
    } catch {
      return res
        .status(409)
        .json({ code: "moyasar_challenge_requires_setup_or_review" });
    }
  }
  // Keep OFF until a durable reconciliation worker and acceptance tests exist.
  if (process.env.MOYASAR_WEBHOOK_INBOX_ENABLED !== "true")
    return res.status(503).json({ message: "Payment webhook inbox disabled" });
  const secret = process.env.MOYASAR_WEBHOOK_SECRET;
  const publishable = process.env.MOYASAR_PUBLISHABLE_KEY;
  if (
    !secret ||
    secret.length < 32 ||
    !publishable ||
    !/^pk_(test|live)_[A-Za-z0-9_-]+$/.test(publishable)
  )
    return res
      .status(503)
      .json({ message: "Payment webhook inbox unavailable" });
  const body = req.body as Record<string, unknown> | undefined;
  if (
    !body ||
    typeof body.secret_token !== "string" ||
    body.secret_token.length > 4096 ||
    !timingSafeEqual(digest(body.secret_token), digest(secret))
  )
    return res.status(401).json({ message: "Invalid webhook authentication" });
  if (typeof body.type !== "string" || !events.has(body.type))
    return res.status(400).json({ message: "Unsupported payment event" });
  if (body.live !== publishable.startsWith("pk_live_"))
    return res.status(400).json({ message: "Payment environment mismatch" });
  const payment = body.data as Record<string, unknown> | undefined;
  if (
    typeof body.id !== "string" ||
    !/^[A-Za-z0-9_-]{1,160}$/.test(body.id) ||
    !payment ||
    typeof payment.id !== "string" ||
    !/^[A-Za-z0-9_-]{1,160}$/.test(payment.id) ||
    typeof payment.amount !== "number" ||
    !Number.isSafeInteger(payment.amount) ||
    payment.amount <= 0 ||
    typeof payment.currency !== "string" ||
    typeof payment.status !== "string"
  )
    return res.status(400).json({ message: "Invalid payment event" });
  const [owner] = await ledger(req.scope).listPaymentOwnerships(
    { payment_id: payment.id },
    { take: 1 },
  );
  if (
    !owner ||
    owner.account_hash !== paymentAccountHash(publishable) ||
    owner.mode !== (body.live ? "live" : "test") ||
    owner.amount_minor !== String(payment.amount) ||
    owner.currency !== payment.currency
  )
    return res
      .status(409)
      .json({ message: "Payment ownership requires reconciliation" });
  await recordPaymentEvent(req.scope, {
    event_id: body.id,
    ownership_id: owner.id,
    event_type: body.type,
    payment_status: payment.status,
  });
  return res.status(202).json({ received: true, processing: "pending" });
}
