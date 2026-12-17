import { merchantPublicGatewayConfiguration } from "../../../../lib/payment-connection/merchant-public-configuration";
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { nativeMoyasarTestConfiguration } from "../../../../lib/native-moyasar-configuration";
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    if (process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true")
      return res.json(
        await merchantPublicGatewayConfiguration(req.scope, "moyasar"),
      );
    return res.json(nativeMoyasarTestConfiguration());
  } catch {
    return res.status(503).json({ enabled: false });
  }
}
