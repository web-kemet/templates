import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import {
  customerMerchantActor,
  customerListQuery,
  listMerchantCustomers,
} from "../../../lib/merchant-customers";
export function merchantCustomerActor(req: AuthenticatedMedusaRequest) {
  if (req.auth_context?.actor_type !== "user") throw Error("Merchant required");
  return customerMerchantActor(req.auth_context.actor_id);
}
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  let actor;
  try {
    actor = merchantCustomerActor(req);
  } catch {
    return res.status(403).json({ code: "merchant_required" });
  }
  try {
    customerListQuery(req.query);
  } catch {
    return res.status(400).json({ code: "invalid_customer_filters" });
  }
  try {
    return res.json(await listMerchantCustomers(req.scope, actor, req.query));
  } catch {
    return res.status(503).json({ code: "customers_unavailable" });
  }
}
