import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  readTaxonomy,
  writeTaxonomy,
  TaxonomyError,
} from "../../../lib/merchant-taxonomy";
import { merchantCustomerActor } from "../merchant-customers/route";
export function taxonomyHeaders(res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
}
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
    return res.json(await readTaxonomy(req.scope, actor));
  } catch (e) {
    return res
      .status(e instanceof TaxonomyError ? e.status : 503)
      .json({ code: "taxonomy_unavailable" });
  }
}
export async function POST(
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
    return res.json(await writeTaxonomy(req.scope, actor, req.body));
  } catch (e) {
    return res
      .status(e instanceof TaxonomyError ? e.status : 503)
      .json({ code: "taxonomy_change_unconfirmed" });
  }
}
