import { model } from "@medusajs/framework/utils";
/** Durable cart freeze; no automatic expiry/takeover while an invoice can be payable. */
export const GatewayCheckout = model.define("gateway_checkout", {
  id: model.id({ prefix: "gco" }).primaryKey(),
  cart_id: model.text().unique(),
  snapshot_hash: model.text(),
  pricing_snapshot_hash: model.text().nullable(),
  provider_id: model.text(),
  state: model.enum(["creating", "ready", "needs_review"]).default("creating"),
  session_id: model.text().nullable(),
});
