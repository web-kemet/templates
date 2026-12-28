import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { connectionOwner } from "../../../lib/payment-connection/access";
import { readSaudiOrderDocuments } from "../../../lib/fiscal/native-order-documents";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    await connectionOwner(req, "fiscal");
    if (Object.keys(req.query).length) throw Error();
    return res.json(await readSaudiOrderDocuments(req.scope));
  } catch {
    return res
      .status(403)
      .json({ code: "saudi_order_documents_unavailable_or_forbidden" });
  }
}
