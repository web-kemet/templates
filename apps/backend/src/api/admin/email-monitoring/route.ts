import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { readMonitoring } from "../../../lib/email-monitoring/service";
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
  try {
    return res.json(await readMonitoring(req.scope));
  } catch {
    return res.status(503).json({ code: "email_monitoring_unavailable" });
  }
}
