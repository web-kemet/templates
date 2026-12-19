import type { MedusaContainer } from "@medusajs/framework/types";
import { dispatchLifecycleEmail } from "../lib/customer-lifecycle-email";
export default async function customerLifecycleEmail(scope: MedusaContainer) {
  for (let i = 0; i < 20; i++) {
    const result = await dispatchLifecycleEmail(scope);
    if (result.state === "disabled" || result.state === "idle") break;
  }
}
export const config = {
  name: "customer-lifecycle-email",
  schedule: "* * * * *",
};
