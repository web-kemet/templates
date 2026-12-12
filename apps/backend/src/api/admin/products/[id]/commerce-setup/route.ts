import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { Modules, MedusaError } from "@medusajs/framework/utils";
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows";
import { productReadiness } from "../../../../../lib/product-readiness";
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await productReadiness(req.scope, req.params.id));
}
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = req.body as Record<string, unknown>;
  if (!body || typeof body.profile_id !== "string" || body.confirm !== true)
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Choose a profile and confirm",
    );
  await req.scope
    .resolve(Modules.LOCKING)
    .execute(`product-shipping-profile:${req.params.id}`, async () => {
      const current = await productReadiness(req.scope, req.params.id);
      if (current.revision !== body._revision)
        throw new MedusaError(
          MedusaError.Types.CONFLICT,
          "Shipping profile changed. Reload first.",
        );
      if (!current.profiles.some((p) => p.id === body.profile_id))
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "Unknown shipping profile",
        );
      await updateProductsWorkflow(req.scope).run({
        input: {
          selector: { id: req.params.id },
          update: { shipping_profile_id: body.profile_id as string },
        },
      });
    });
  res.json(await productReadiness(req.scope, req.params.id));
}
