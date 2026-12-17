import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { readOrderEmails } from "../../../lib/order-email/read";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    // Native /admin authentication + the existing merchant session fence remain in force.
    // One merchant account; do not couple read-only email status to gateway-vault permissions.
    if (
      req.auth_context?.actor_type !== "user" ||
      !/^user_[A-Za-z0-9]+$/.test(req.auth_context.actor_id)
    )
      throw Error("Merchant required");
    return res.json(await readOrderEmails(req.scope));
  } catch {
    return res.status(403).json({ code: "order_emails_unavailable" });
  }
}
