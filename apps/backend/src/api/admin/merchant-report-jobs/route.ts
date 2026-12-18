import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  reportActor,
  listReportJobs,
  queueReport,
} from "../../../lib/merchant-report-jobs";
export function merchantReportActor(req: AuthenticatedMedusaRequest) {
  if (req.auth_context?.actor_type !== "user") throw Error("Merchant required");
  return reportActor(req.auth_context.actor_id);
}
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    return res.json({
      jobs: await listReportJobs(req.scope, merchantReportActor(req)),
    });
  } catch {
    return res.status(403).json({ code: "reports_unavailable" });
  }
}
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    const actor = merchantReportActor(req);
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body))
      throw Error();
    return res.json({
      job: await queueReport(
        req.scope,
        actor,
        req.body as Record<string, unknown>,
      ),
    });
  } catch {
    return res
      .status(409)
      .json({
        code: "report_not_queued",
        message: "Check filters, active jobs and daily budget (10 reports).",
      });
  }
}
