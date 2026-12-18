import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { merchantReportActor } from "../../route";
import { downloadReportJob } from "../../../../../lib/merchant-report-jobs";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    const file = await downloadReportJob(
      req.scope,
      merchantReportActor(req),
      req.params.id,
    );
    res.setHeader(
      "Content-Type",
      file.format === "xlsx"
        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        : "text/csv; charset=utf-8",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${file.dataset === "movements" ? "payment-movements-v1" : "order-accounting-v1"}.${file.format}"`,
    );
    return res.send(file.content);
  } catch {
    return res.status(404).json({ code: "report_unavailable" });
  }
}
