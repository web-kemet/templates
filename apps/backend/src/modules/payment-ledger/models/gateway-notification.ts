import { model } from "@medusajs/framework/utils";
/** Immutable normalized inbox observation, not a payment/order state transition. */
export const GatewayNotification = model.define("gateway_notification", {
  id: model.id({ prefix: "gn" }).primaryKey(),
  event_key: model.text().unique(),
  binding_id: model.text().index(),
  attempt_id: model.text().index(),
  payment_status: model.text(),
  price_amount: model.text(),
  price_currency: model.text(),
  pay_currency: model.text(),
  payload_hash: model.text(),
  attempts: model.number().default(0),
  next_attempt_at: model.dateTime().nullable(),
  last_code: model.text().nullable(),
  state: model.enum(["pending", "verified", "needs_review"]).default("pending"),
});
