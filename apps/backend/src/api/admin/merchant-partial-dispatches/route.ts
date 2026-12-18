import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { connectionOwner } from "../../../lib/payment-connection/access";
import { readPartialDispatches } from "../../../lib/order-operations/partial-dispatch";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    if (Object.keys(req.query).length) throw Error("Unexpected query");
    await connectionOwner(req);
    return res.json(await readPartialDispatches(req.scope));
  } catch {
    return res.status(403).json({ code: "order_operations_unavailable" });
  }
}
