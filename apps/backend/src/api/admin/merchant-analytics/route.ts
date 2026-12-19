import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { merchantAnalytics } from "../../../lib/merchant-analytics";
import { reportQuery } from "../../../lib/merchant-reports";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  if (
    req.auth_context?.actor_type !== "user" ||
    !/^user_[A-Za-z0-9]+$/.test(req.auth_context.actor_id)
  )
    return res.status(403).json({ code: "merchant_required" });
  let query;
  try {
    query = reportQuery({ ...req.query, format: "csv" });
  } catch {
    return res.status(400).json({ code: "invalid_filters" });
  }
  try {
    return res.json(await merchantAnalytics(req.scope, query));
  } catch {
    return res
      .status(422)
      .json({
        code: "analytics_unavailable",
        message:
          "Narrow the range; maximum 5000 orders and 5000 movement events. Incomplete accounting is not shown as zero.",
      });
  }
}
