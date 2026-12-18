import type { MedusaContainer } from "@medusajs/framework/types";
import { dispatchNativePaidEmail } from "../lib/order-email/native";
export default async function nativePaidOrderEmail(scope: MedusaContainer) {
  try {
    await dispatchNativePaidEmail(scope);
  } catch {
    throw Error("Native order email processing unavailable");
  }
}
export const config = {
  name: "native-paid-order-email",
  schedule: "* * * * *",
};
