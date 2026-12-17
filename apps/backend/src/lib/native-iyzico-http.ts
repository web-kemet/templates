import { merchantIyzicoConfiguration } from "./payment-connection/merchant-public-configuration";
import { merchantCheckoutInstallation } from "./payment-connection/merchant-checkout";
import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  nativeIyzicoTestConfiguration,
  iyzicoBridgeAuthenticated,
} from "./native-iyzico-configuration";
import { bindNewCheckoutOwner } from "./checkout-persistence/checkout-owner";
import {
  assertNativeIyzicoOwner,
  nativeIyzicoHandoff,
  completeNativeIyzico,
} from "./native-iyzico-checkout";
export async function nativeIyzicoHttp(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
  operation: "bind" | "handoff" | "complete",
) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  try {
    const merchant = process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true";
    const access = merchant
      ? {
          enabled: true,
          bridgeSecret: merchantCheckoutInstallation().bridgeSecret,
        }
      : nativeIyzicoTestConfiguration();
    if (!access.enabled) return res.status(503).json({ status: "disabled" });
    if (
      !iyzicoBridgeAuthenticated(
        req.headers["x-checkout-bridge"],
        access.bridgeSecret,
      )
    )
      return res.status(403).json({ status: "unavailable" });
    const capability = req.headers["x-checkout-owner"],
      body = req.body as Record<string, unknown>;
    if (typeof capability !== "string" || !/^[a-f0-9]{64}$/.test(capability))
      return res.status(403).json({ status: "unavailable" });
    const keys =
      operation === "handoff"
        ? "billing_same_as_shipping,cart_id,delivery_revision,identity_number,price_revision,trusted_ip"
        : "cart_id";
    if (
      !body ||
      Array.isArray(body) ||
      Object.keys(body).sort().join(",") !== keys ||
      typeof body.cart_id !== "string" ||
      !/^cart_[A-Za-z0-9]+$/.test(body.cart_id)
    )
      return res.status(400).json({ status: "unavailable" });
    const proof = {
      capability,
      customerId: req.auth_context?.actor_id || null,
    };
    if (operation === "bind") {
      const db = req.scope.resolve<Knex>(
        ContainerRegistrationKeys.PG_CONNECTION,
      );
      await db.transaction(async (trx) => {
        await trx.raw(
          "set local lock_timeout='5s';set local statement_timeout='15s'",
        );
        await bindNewCheckoutOwner(trx, body.cart_id as string, proof);
      });
      return res.json({ status: "bound" });
    }
    // Authenticate ownership before resolving gateway/card/session information.
    try {
      await assertNativeIyzicoOwner(req.scope, body.cart_id, proof);
    } catch {
      return res.status(403).json({ status: "unavailable" });
    }
    const configuration = merchant
      ? await merchantIyzicoConfiguration(
          req.scope,
          operation === "complete" ? body.cart_id : undefined,
        )
      : nativeIyzicoTestConfiguration();
    if (!configuration.enabled) throw Error("iyzico checkout unavailable");
    if (operation === "complete")
      return res.json(
        await completeNativeIyzico(
          req.scope,
          body.cart_id,
          proof,
          configuration,
        ),
      );
    if (
      typeof body.delivery_revision !== "string" ||
      !/^[a-f0-9]{64}$/.test(body.delivery_revision) ||
      typeof body.price_revision !== "string" ||
      !/^[a-f0-9]{64}$/.test(body.price_revision) ||
      typeof body.identity_number !== "string" ||
      !/^[0-9]{5,20}$/.test(body.identity_number) ||
      typeof body.trusted_ip !== "string" ||
      body.trusted_ip.length > 45 ||
      body.billing_same_as_shipping !== true
    )
      return res.status(400).json({ status: "unavailable" });
    return res.json(
      await nativeIyzicoHandoff(
        req.scope,
        {
          cart_id: body.cart_id,
          delivery_revision: body.delivery_revision,
          price_revision: body.price_revision,
          identity_number: body.identity_number,
          trusted_ip: body.trusted_ip,
          billing_same_as_shipping: true,
        },
        proof,
        configuration,
      ),
    );
  } catch {
    return res.status(409).json({ status: "review" });
  }
}
