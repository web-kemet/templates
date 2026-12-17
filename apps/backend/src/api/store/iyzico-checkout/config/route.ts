import { merchantPublicGatewayConfiguration } from "../../../../lib/payment-connection/merchant-public-configuration";
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { nativeIyzicoTestConfiguration } from "../../../../lib/native-iyzico-configuration";
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    if (process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true")
      return res.json(
        await merchantPublicGatewayConfiguration(req.scope, "iyzico"),
      );
    const configuration = nativeIyzicoTestConfiguration();
    return res.json(
      configuration.enabled
        ? {
            enabled: true,
            mode: configuration.mode,
            provider_id: configuration.provider_id,
          }
        : { enabled: false },
    );
  } catch {
    return res.status(503).json({ enabled: false });
  }
}
