import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { connectionOwner } from "../../../../lib/payment-connection/access";
import { readProductionArchive } from "../../../../lib/fiscal/production-issuer";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    await connectionOwner(req, "fiscal");
    if (Object.keys(req.query).length) throw Error();
    return res.json(await readProductionArchive(req.scope));
  } catch {
    return res
      .status(403)
      .json({ code: "fiscal_archive_unavailable_or_forbidden" });
  }
}
