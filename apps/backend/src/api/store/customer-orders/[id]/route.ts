import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { readCustomerOrder } from "../../../../lib/customer-orders";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  if (req.auth_context?.actor_type !== "customer")
    return res.status(401).json({ code: "sign_in_required" });
  try {
    return res.json(
      await readCustomerOrder(
        req.scope,
        req.auth_context.actor_id,
        req.params.id,
      ),
    );
  } catch {
    return res.status(404).json({ code: "order_unavailable" });
  }
}
