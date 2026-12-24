import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { validateContent } from "../../../../lib/storefront-content";

// Native /admin authentication applies. Deliberately no store writes or publish validation.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const content = validateContent(req.body as Record<string, unknown>);
  res.setHeader("Cache-Control", "private, no-store");
  res.json({ content });
}
