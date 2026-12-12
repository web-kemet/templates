import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  commerceSettings,
  saveCommerceSettings,
} from "../../../lib/commerce-settings";
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await commerceSettings(req.scope));
}
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.json(
    await saveCommerceSettings(req.scope, req.body as Record<string, unknown>),
  );
}
