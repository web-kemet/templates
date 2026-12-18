import type { MedusaContainer } from "@medusajs/framework/types";
import { dispatchRefundEmail } from "../lib/order-email/refund";
export default async function refundOrderEmail(scope: MedusaContainer) {
  try {
    await dispatchRefundEmail(scope);
  } catch {
    throw Error("Refund result email processing unavailable");
  }
}
export const config = {
  name: "refund-order-email",
  schedule: "* * * * *",
};
