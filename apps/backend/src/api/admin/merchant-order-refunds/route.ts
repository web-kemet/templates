import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { connectionOwner } from "../../../lib/payment-connection/access";
import { readNativeRefundOrders } from "../../../lib/order-operations/refund";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    await connectionOwner(req);
    return res.json(await readNativeRefundOrders(req.scope));
  } catch {
    return res.status(403).json({ code: "native_refunds_unavailable" });
  }
}
