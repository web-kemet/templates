import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { contentRecord } from "../../../lib/storefront-content";
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { published } = await contentRecord(req.scope);
  res.json({ content: published });
}
