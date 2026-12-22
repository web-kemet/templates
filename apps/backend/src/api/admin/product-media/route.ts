import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { randomUUID } from "node:crypto";
import { optimizeImage } from "../../../lib/optimize-image";

// Product attachment/count/optimistic-concurrency checks remain in the merchant action.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const result = await optimizeImage(
    (req.body as { content?: unknown })?.content,
  );
  const files = await req.scope.resolve(Modules.FILE).createFiles([
    {
      filename: `product-${randomUUID()}.webp`,
      mimeType: "image/webp",
      content: result.data.toString("base64"),
      access: "public",
    },
  ]);
  res.json({ files });
}
