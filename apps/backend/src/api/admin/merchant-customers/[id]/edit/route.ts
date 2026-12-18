import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { merchantCustomerActor } from "../../route";
import {
  readCustomerEditor,
  writeCustomerEditor,
  CustomerEditError,
} from "../../../../../lib/merchant-customer-editor";
function headers(res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
}
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  headers(res);
  let actor;
  try {
    actor = merchantCustomerActor(req);
  } catch {
    return res.status(403).json({ code: "merchant_required" });
  }
  if (Object.keys(req.query).length)
    return res.status(400).json({ code: "invalid_request" });
  try {
    return res.json(await readCustomerEditor(req.scope, actor, req.params.id));
  } catch (e) {
    return res
      .status(e instanceof CustomerEditError ? e.status : 503)
      .json({ code: "customer_editor_unavailable" });
  }
}
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  headers(res);
  let actor;
  try {
    actor = merchantCustomerActor(req);
  } catch {
    return res.status(403).json({ code: "merchant_required" });
  }
  if (Object.keys(req.query).length)
    return res.status(400).json({ code: "invalid_request" });
  try {
    return res.json(
      await writeCustomerEditor(req.scope, actor, req.params.id, req.body),
    );
  } catch (e) {
    return res
      .status(e instanceof CustomerEditError ? e.status : 503)
      .json({ code: "customer_change_unconfirmed" });
  }
}
