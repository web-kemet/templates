import { model } from "@medusajs/framework/utils";
/** Durable write reservation. No buyer identity or raw provider responses. Never reuse/delete. */
export const IyzicoCheckoutAttempt = model.define("iyzico_checkout_attempt", {
  id: model.id({ prefix: "iyzat" }).primaryKey(),
  session_id: model.text().unique(),
  request_hash: model.text(),
  state: model.enum(["creating", "ready"]).default("creating"),
  session_data: model.json().nullable(),
});
