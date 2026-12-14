import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { checkoutCoordinationEnabled } from "../../../../lib/checkout-coordination";
import { checkoutBridgeAuthenticated } from "../../../../lib/checkout-bridge";
import { recordedNowpaymentsOrder } from "../../../../lib/nowpayments-completion";
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  if (!checkoutCoordinationEnabled())
    return res.status(503).json({ status: "disabled" });
  if (!checkoutBridgeAuthenticated(req.headers["x-checkout-bridge"]))
    return res.status(403).json({ status: "unavailable" });
  const body = req.body as Record<string, unknown>;
  if (
    !body ||
    Object.keys(body).join(",") !== "cart_id" ||
    typeof body.cart_id !== "string" ||
    !/^cart_[A-Za-z0-9]+$/.test(body.cart_id)
  )
    return res.status(400).json({ status: "unavailable" });
  try {
    return res.json(await recordedNowpaymentsOrder(req.scope, body.cart_id));
  } catch {
    return res.status(409).json({ status: "review" });
  }
}
