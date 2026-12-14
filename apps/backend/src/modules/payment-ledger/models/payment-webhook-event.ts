import { model } from "@medusajs/framework/utils";

// Normalized allowlist only: no raw payload, tokens, card data or customer details.
export const PaymentWebhookEvent = model.define("payment_webhook_event", {
  id: model.id({ prefix: "pwe" }).primaryKey(),
  event_id: model.text().unique(),
  ownership_id: model.text().index(),
  fingerprint: model.text(),
  event_type: model.text(),
  payment_status: model.text(),
  state: model
    .enum(["pending", "processed", "needs_review"])
    .default("pending"),
  processed_at: model.dateTime().nullable(),
});
