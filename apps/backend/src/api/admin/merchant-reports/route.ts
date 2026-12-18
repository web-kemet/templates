import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  orderAccountingReport,
  reportQuery,
} from "../../../lib/merchant-reports";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (
    req.auth_context?.actor_type !== "user" ||
    !/^user_[A-Za-z0-9]+$/.test(req.auth_context.actor_id)
  )
    return res.status(403).json({ code: "merchant_required" });
  let query;
  try {
    query = reportQuery(req.query);
  } catch {
    return res.status(400).json({ code: "invalid_report_filters" });
  }
  try {
    const bytes = await orderAccountingReport(req.scope, query);
    res.setHeader(
      "Content-Type",
      query.format === "xlsx"
        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        : "text/csv; charset=utf-8",
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="order-accounting-v1.${query.format}"`,
    );
    return res.send(bytes);
  } catch {
    return res
      .status(422)
      .json({
        code: "report_unavailable",
        message:
          "Narrow the date range. Maximum 5000 orders; incomplete or unsupported accounting fails closed.",
      });
  }
}
