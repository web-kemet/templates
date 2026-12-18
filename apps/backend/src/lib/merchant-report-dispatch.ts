import type { MedusaContainer } from "@medusajs/framework/types";
import { generateAccountingReport, type ReportQuery } from "./merchant-reports";
import { generateMovementReport } from "./merchant-movement-report";
export function generateMerchantReport(
  scope: MedusaContainer,
  query: ReportQuery,
  background = false,
) {
  return query.dataset === "movements"
    ? generateMovementReport(scope, query, background)
    : generateAccountingReport(scope, query, background);
}
