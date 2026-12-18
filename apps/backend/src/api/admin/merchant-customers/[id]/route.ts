import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { merchantCustomerActor } from "../route";
import {
  customerDetailQuery,
  customerId,
  readMerchantCustomer,
} from "../../../../lib/merchant-customers";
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
    customerId(req.params.id);
    customerDetailQuery(req.query);
  } catch {
    return res.status(400).json({ code: "invalid_customer_filters" });
  }
  try {
    return res.json(
      await readMerchantCustomer(req.scope, actor, req.params.id, req.query),
    );
  } catch {
    return res.status(404).json({ code: "customer_unavailable" });
  }
}
