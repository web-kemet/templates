import { model } from "@medusajs/framework/utils";
/** One irreversible completion dispatch per frozen cart; ambiguous work never retries. */
export const GatewayCompletion = model.define("gateway_completion", {
  id: model.id({ prefix: "gcm" }).primaryKey(),
  cart_id: model.text().unique(),
  session_id: model.text().unique(),
  state: model
    .enum(["completing", "finished", "needs_review"])
    .default("completing"),
  order_id: model.text().unique().nullable(),
  workflow_id: model.text().unique().nullable(),
});
