import { model } from "@medusajs/framework/utils";
export const MerchantSessionFence = model.define("merchant_session_fence", {
  id: model.id().primaryKey(),
  invalid_before: model.dateTime(),
});
