import type { MedusaContainer } from "@medusajs/framework/types";
import { dispatchPaidOrderEmail } from "../lib/order-email/dispatch";
export default async function paidOrderEmail(scope: MedusaContainer) {
  try {
    await dispatchPaidOrderEmail(scope);
  } catch {
    throw Error("Order email processing unavailable");
  }
}
export const config = { name: "paid-order-email", schedule: "* * * * *" };
