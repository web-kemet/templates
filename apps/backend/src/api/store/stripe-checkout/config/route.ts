import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { nativeStripeTestConfiguration } from "../../../../lib/native-stripe-configuration";
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    return res.json(nativeStripeTestConfiguration());
  } catch {
    return res.status(503).json({ enabled: false });
  }
}
