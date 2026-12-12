import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { readBrand } from "../../../lib/brand-settings";
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ settings: await readBrand(req.scope) });
}
