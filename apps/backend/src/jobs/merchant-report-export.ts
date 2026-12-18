import type { MedusaContainer } from "@medusajs/framework/types";
import {
  expireReportJobs,
  processReportJob,
} from "../lib/merchant-report-jobs";
export default async function merchantReportExport(scope: MedusaContainer) {
  try {
    await expireReportJobs(scope);
    await processReportJob(scope);
  } catch {
    throw Error("Report export processing unavailable");
  }
}
export const config = { name: "merchant-report-export", schedule: "* * * * *" };
