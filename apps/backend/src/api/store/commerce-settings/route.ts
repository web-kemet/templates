import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { publicCommerceSettings } from "../../../lib/commerce-settings";
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await publicCommerceSettings(req.scope));
}
