import { Modules, MedusaError } from "@medusajs/framework/utils";
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  readBrand,
  brandRevision,
  brandRecord,
  validateBrand,
} from "../../../lib/brand-settings";
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const settings = await readBrand(req.scope);
  res.json({ settings, revision: brandRevision(settings) });
}
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const settings = validateBrand(req.body);
  const revision = (req.body as Record<string, unknown>)._revision;
  await req.scope
    .resolve(Modules.LOCKING)
    .execute("platform-store-settings", async () => {
      const current = await readBrand(req.scope);
      if (revision !== brandRevision(current))
        throw new MedusaError(
          MedusaError.Types.CONFLICT,
          "Settings changed. Reload before saving.",
        );
      const { service, store } = await brandRecord(req.scope);
      await service.updateStores(store.id, {
        metadata: { ...store.metadata, platform_brand: settings },
      });
    });
  res.json({ settings, revision: brandRevision(settings) });
}
