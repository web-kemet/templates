import type { MedusaContainer } from "@medusajs/framework/types";
import { submitNextProductionInvoice } from "../lib/fiscal/production-issuer";
/** No automatic replay. A committed dispatch with no receipt is held for manual same-document reconciliation. */
export default async function submitSaudiProduction(scope: MedusaContainer) {
  for (let n = 0; n < 5; n++) {
    const r = await submitNextProductionInvoice(scope);
    if (["disabled", "paused", "idle"].includes(r.state)) break;
  }
}
export const config = {
  name: "saudi-production-submission",
  schedule: "* * * * *",
};
