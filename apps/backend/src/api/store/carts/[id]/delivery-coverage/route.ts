import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { deliveryCoverage } from "../../../../../lib/delivery-coverage";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ coverage: await deliveryCoverage(req.scope, req.params.id) });
}
