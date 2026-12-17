import { model } from "@medusajs/framework/utils";
/** First refund only, durable across native workflow compensation/process failure. */
export const IyzicoRefundAttempt = model.define("iyzico_refund_attempt", {
  id: model.id({ prefix: "iyzrf" }).primaryKey(),
  session_id: model.text().unique(),
  payment_key: model.text().unique(),
  request_hash: model.text(),
  state: model.enum(["creating", "ready"]).default("creating"),
  receipt: model.json().nullable(),
});
