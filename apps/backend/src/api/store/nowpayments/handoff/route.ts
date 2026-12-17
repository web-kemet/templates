import { merchantNowpaymentsInstalled } from "../../../../lib/payment-connection/nowpayments-activation";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { assertCheckoutOwner } from "../../../../lib/checkout-persistence/checkout-owner";
import { checkoutBridgeAuthenticated } from "../../../../lib/checkout-bridge";
import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { checkoutCoordinationEnabled } from "../../../../lib/checkout-coordination";
import { coordinatedNowpaymentsHandoff } from "../../../../lib/nowpayments-handoff";
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "no-store");
  if (!(checkoutCoordinationEnabled() || merchantNowpaymentsInstalled()))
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
  const capability = req.headers["x-checkout-owner"];
  if (typeof capability !== "string")
    return res.status(403).json({ code: "payment_unavailable" });
  try {
    const db = req.scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
    await db.transaction(async (trx) => {
      await trx.raw("set local lock_timeout='5s'");
      await assertCheckoutOwner(trx, body.cart_id as string, {
        capability,
        customerId: req.auth_context?.actor_id || null,
      });
    });
  } catch {
    return res.status(403).json({ code: "payment_unavailable" });
  }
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
