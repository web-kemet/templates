import { model } from "@medusajs/framework/utils";
/** A remote payment cannot be reassigned to another checkout attempt. */
export const GatewayPaymentBinding = model.define("gateway_payment_binding", {
  id: model.id({ prefix: "gpb" }).primaryKey(),
  payment_key: model.text().unique(),
  attempt_id: model.text().index(),
  payment_id: model.text(),
  account_hash: model.text(),
});
