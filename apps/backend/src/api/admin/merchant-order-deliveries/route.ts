import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { connectionOwner } from "../../../lib/payment-connection/access";
import { readDeliveries } from "../../../lib/order-operations/delivery";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    await connectionOwner(req);
    return res.json(await readDeliveries(req.scope));
  } catch {
    return res.status(403).json({ code: "order_operations_unavailable" });
  }
}
