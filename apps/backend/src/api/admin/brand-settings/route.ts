import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  readBrand,
  brandRecord,
  validateBrand,
} from "../../../lib/brand-settings";
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ settings: await readBrand(req.scope) });
}
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const settings = validateBrand(req.body);
  const { service, store } = await brandRecord(req.scope);
  await service.updateStores(store.id, {
    metadata: { ...store.metadata, platform_brand: settings },
  });
  res.json({ settings });
}
