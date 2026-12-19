import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { requestCustomerReturn } from "../../../../../lib/customer-orders";
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.auth_context?.actor_type !== "customer")
    return res.status(401).json({ code: "sign_in_required" });
  try {
    return res
      .status(202)
      .json(
        await requestCustomerReturn(
          req.scope,
          req.auth_context.actor_id,
          req.params.id,
          req.body,
        ),
      );
  } catch {
    return res
      .status(409)
      .json({ code: "return_unavailable_reload_or_contact_store" });
  }
}
