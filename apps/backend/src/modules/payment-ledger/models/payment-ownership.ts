import { model } from "@medusajs/framework/utils";

// Never soft-delete/reuse a payment ownership claim during normal operation.
export const PaymentOwnership = model.define("payment_ownership", {
  id: model.id({ prefix: "pown" }).primaryKey(),
  session_id: model.text().unique(),
  payment_id: model.text().unique(),
  intent_id: model.text().unique(),
  account_hash: model.text(),
  mode: model.enum(["test", "live"]),
  amount_minor: model.text(),
  currency: model.text(),
});
