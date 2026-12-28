import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  connectionOwner,
  confirmConnectionPassword,
} from "../../../lib/payment-connection/access";
import { assertConnectionWriteRequest } from "../../../lib/payment-connection/write-request";
import { admitConnectionStepup } from "../../../lib/payment-connection/repository";
import {
  productionIssuerCommand,
  executeProductionIssuer,
  readProductionIssuer,
} from "../../../lib/fiscal/production-issuer";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    await connectionOwner(req, "fiscal");
    if (Object.keys(req.query).length) throw Error();
    return res.json(await readProductionIssuer(req.scope));
  } catch {
    return res
      .status(403)
      .json({ code: "production_fiscal_unavailable_or_forbidden" });
  }
}
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    assertConnectionWriteRequest(req.headers);
    await connectionOwner(req, "fiscal");
    const c = productionIssuerCommand(req.body);
    await admitConnectionStepup(req.scope);
    const actor = await confirmConnectionPassword(
      req,
      c.password,
      c.mfa_code,
      "fiscal",
    );
    return res.json(await executeProductionIssuer(req.scope, actor, c));
  } catch {
    return res
      .status(409)
      .json({ code: "production_fiscal_reload_reauthenticate_or_review" });
  }
}
