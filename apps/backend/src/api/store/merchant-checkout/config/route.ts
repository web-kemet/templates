import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { readMerchantSelection } from "../../../../lib/payment-connection/merchant-checkout";
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    const selection = await readMerchantSelection(req.scope);
    return res.json({
      enabled: selection.state === "enabled",
      gateway: selection.state === "enabled" ? selection.gateway : null,
      mode: "test",
    });
  } catch {
    return res.status(503).json({ enabled: false, gateway: null });
  }
}
