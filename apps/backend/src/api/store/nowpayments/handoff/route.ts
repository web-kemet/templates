import { checkoutBridgeAuthenticated } from "../../../../lib/checkout-bridge";
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { checkoutCoordinationEnabled } from "../../../../lib/checkout-coordination";
import { coordinatedNowpaymentsHandoff } from "../../../../lib/nowpayments-handoff";
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (!checkoutCoordinationEnabled())
    return res.status(503).json({ code: "payment_unavailable" });
  if (!checkoutBridgeAuthenticated(req.headers["x-checkout-bridge"]))
    return res.status(403).json({ code: "payment_unavailable" });
  const body = req.body as Record<string, unknown>;
  if (
    !body ||
    Object.keys(body).sort().join(",") !==
      "amount,cart_id,currency,delivery_revision,price_revision" ||
    typeof body.cart_id !== "string" ||
    !/^cart_[A-Za-z0-9]+$/.test(body.cart_id) ||
    typeof body.amount !== "number" ||
    !Number.isFinite(body.amount) ||
    body.amount <= 0 ||
    typeof body.price_revision !== "string" ||
    !/^[a-f0-9]{64}$/.test(body.price_revision) ||
    typeof body.delivery_revision !== "string" ||
    !/^[a-f0-9]{64}$/.test(body.delivery_revision) ||
    typeof body.currency !== "string" ||
    !/^[a-z]{3}$/.test(body.currency)
  )
    return res.status(400).json({ code: "invalid_checkout" });
  try {
    return res.json(
      await coordinatedNowpaymentsHandoff(req.scope, {
        cart_id: body.cart_id,
        amount: body.amount,
        currency: body.currency,
        delivery_revision: body.delivery_revision,
        price_revision: body.price_revision,
      }),
    );
  } catch {
    return res.status(409).json({ code: "checkout_requires_review" });
  }
}
