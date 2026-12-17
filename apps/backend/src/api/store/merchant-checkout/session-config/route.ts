import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  merchantCheckoutInstallation,
  merchantSessionConfiguration,
} from "../../../../lib/payment-connection/merchant-checkout";
import { iyzicoBridgeAuthenticated } from "../../../../lib/native-iyzico-configuration";
import { assertNativeIyzicoOwner } from "../../../../lib/native-iyzico-checkout";
/** Return only the original public key for an authenticated browser's existing native session. */
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  try {
    const config = merchantCheckoutInstallation(),
      body = req.body as Record<string, unknown>,
      capability = req.headers["x-checkout-owner"];
    if (
      !iyzicoBridgeAuthenticated(
        req.headers["x-checkout-bridge"],
        config.bridgeSecret,
      ) ||
      typeof capability !== "string" ||
      !body ||
      Object.keys(body).sort().join() !== "cart_id,gateway" ||
      typeof body.cart_id !== "string" ||
      !/^cart_[A-Za-z0-9]+$/.test(body.cart_id) ||
      (body.gateway !== "stripe" && body.gateway !== "moyasar")
    )
      throw Error("Owned merchant session required");
    await assertNativeIyzicoOwner(req.scope, body.cart_id, {
      capability,
      customerId: req.auth_context?.actor_id || null,
    });
    const { data } = await req.scope
      .resolve(ContainerRegistrationKeys.QUERY)
      .graph({
        entity: "cart",
        filters: { id: body.cart_id },
        fields: [
          "payment_collection.payment_sessions.id",
          "payment_collection.payment_sessions.provider_id",
        ],
      });
    const sessions = data[0]?.payment_collection?.payment_sessions || [],
      provider = `pp_${body.gateway}_${body.gateway}`;
    if (
      data.length !== 1 ||
      sessions.length !== 1 ||
      !sessions[0] ||
      sessions[0].provider_id !== provider
    )
      throw Error("Pinned merchant session required");
    const saved = await merchantSessionConfiguration(
      req.scope,
      body.gateway,
      sessions[0].id,
    );
    return res.json({
      enabled: true,
      mode: "test",
      provider_id: provider,
      publishable_key: saved.credentials.publishable_key,
      ...(body.gateway === "moyasar"
        ? { callback_url: saved.origin + "/en/moyasar-return" }
        : {}),
    });
  } catch {
    return res.status(409).json({ enabled: false });
  }
}
