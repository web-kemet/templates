import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { Modules, MedusaError } from "@medusajs/framework/utils";
import { brandRecord } from "../../../lib/brand-settings";
import {
  contentRecord,
  validateContent,
  validateContentProducts,
} from "../../../lib/storefront-content";
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await contentRecord(req.scope));
}
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = req.body as Record<string, unknown>;
  const draft = validateContent(body);
  if (!["save", "publish"].includes(String(body._operation)))
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid operation");
  await req.scope
    .resolve(Modules.LOCKING)
    .execute("platform-store-settings", async () => {
      const current = await contentRecord(req.scope);
      if (body._revision !== current.revision)
        throw new MedusaError(
          MedusaError.Types.CONFLICT,
          "Content changed. Reload before saving.",
        );
      if (body._operation === "publish")
        await validateContentProducts(req.scope, draft);
      const { service, store } = await brandRecord(req.scope);
      await service.updateStores(store.id, {
        metadata: {
          ...store.metadata,
          platform_content: {
            schema_version: 1,
            draft,
            published:
              body._operation === "publish" ? draft : current.published,
          },
        },
      });
    });
  res.json(await contentRecord(req.scope));
}
