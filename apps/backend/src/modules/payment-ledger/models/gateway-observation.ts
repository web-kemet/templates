import { model } from "@medusajs/framework/utils";
/** Provider-fetched evidence only, not a paid/order transition. */
export const GatewayObservation = model.define("gateway_observation", {
  id: model.id({ prefix: "gobs" }).primaryKey(),
  observation_key: model.text().unique(),
  notification_id: model.text().index(),
  binding_id: model.text().index(),
  payment_status: model.text(),
  verified_at: model.dateTime(),
});
