import { model } from "@medusajs/framework/utils";
export const MerchantEmailLimit = model.define("merchant_email_limit", {
  id: model.id().primaryKey(),
  count: model.number().default(0),
  last_at: model.dateTime(),
  expires_at: model.dateTime(),
});
