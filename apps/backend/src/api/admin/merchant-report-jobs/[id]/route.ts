import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { merchantReportActor } from "../route";
import {
  readReportJob,
  cancelReportJob,
} from "../../../../lib/merchant-report-jobs";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    return res.json({
      job: await readReportJob(
        req.scope,
        merchantReportActor(req),
        req.params.id,
      ),
    });
  } catch {
    return res.status(404).json({ code: "report_unavailable" });
  }
}
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    const actor = merchantReportActor(req);
    if (
      !req.body ||
      Object.keys(req.body).join(",") !== "operation" ||
      (req.body as { operation?: string }).operation !== "cancel"
    )
      throw Error();
    await cancelReportJob(req.scope, actor, req.params.id);
    return res.json({ canceled: true });
  } catch {
    return res.status(409).json({ code: "report_not_canceled" });
  }
}
