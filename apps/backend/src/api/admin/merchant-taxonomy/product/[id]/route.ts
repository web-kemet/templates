import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  readTaxonomy,
  TaxonomyError,
} from "../../../../../lib/merchant-taxonomy";
import { merchantCustomerActor } from "../../../merchant-customers/route";
import { taxonomyHeaders } from "../../route";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  taxonomyHeaders(res);
  let actor;
  try {
    actor = merchantCustomerActor(req);
  } catch {
    return res.status(403).json({ code: "merchant_required" });
  }
  if (Object.keys(req.query).length)
    return res.status(400).json({ code: "invalid_request" });
  try {
    return res.json(await readTaxonomy(req.scope, actor, req.params.id));
  } catch (e) {
    return res
      .status(e instanceof TaxonomyError ? e.status : 503)
      .json({ code: "taxonomy_unavailable" });
  }
}
