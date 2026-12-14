import { model } from "@medusajs/framework/utils";

/** Creation reservation, not proof of payment. No raw response, API key or IPN secret. */
export const GatewayAttempt = model.define("gateway_attempt", {
  id: model.id({ prefix: "gat" }).primaryKey(),
  session_key: model.text().unique(),
  provider: model.enum(["nowpayments"]),
  account_hash: model.text(),
  session_id: model.text(),
  request_hash: model.text(),
  reference: model.text().unique(),
  amount_minor: model.text(),
  currency: model.text(),
  pay_currency: model.text(),
  state: model.enum(["creating", "ready", "needs_review"]).default("creating"),
  invoice_key: model.text().unique().nullable(),
  invoice_id: model.text().nullable(),
  checkout_url: model.text().nullable(),
  recovered_by: model.text().nullable(),
  recovered_at: model.dateTime().nullable(),
});
