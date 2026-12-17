import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { checkoutBridgeAuthenticated } from "../checkout-bridge";
import {
  CheckoutOwnerUnavailable,
  bindNewCheckoutOwner,
} from "./checkout-owner";
import {
  admissionInstallationOptions,
  ownedCheckoutStatus,
  submitOwnedCheckout,
  type AdmissionInstallationOptions,
} from "./owned-checkout";

type ServerConfiguration = {
  enabled: boolean;
  env?: NodeJS.ProcessEnv;
  installationOptions?: AdmissionInstallationOptions;
  locationId?: string;
};
/** Also exercised over loopback HTTP with the actual isolated native container. */
export async function handleOwnedCheckoutHttp(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
  operation: "submit" | "status" | "bind",
  server: ServerConfiguration,
) {
  res.setHeader("Cache-Control", "private, no-store");
  if (!server.enabled) return res.status(503).json({ status: "disabled" });
  if (!checkoutBridgeAuthenticated(req.headers["x-checkout-bridge"]))
    return res.status(403).json({ status: "unavailable" });
  const capability = req.headers["x-checkout-owner"],
    body = req.body as Record<string, unknown>;
  if (typeof capability !== "string" || !/^[a-f0-9]{64}$/.test(capability))
    return res.status(403).json({ status: "unavailable" });
  if (
    !body ||
    Array.isArray(body) ||
    Object.keys(body).join(",") !== "cart_id" ||
    typeof body.cart_id !== "string" ||
    !/^cart_[A-Za-z0-9]+$/.test(body.cart_id)
  )
    return res.status(400).json({ status: "unavailable" });
  // Only native authenticate middleware may populate this context. Never read actor from body/header.
  const proof = { capability, customerId: req.auth_context?.actor_id || null };
  try {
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
    if (operation === "status")
      return res.json(
        await ownedCheckoutStatus(req.scope, body.cart_id, proof),
      );
    // Authenticate against durable ownership before loading any provider configuration.
    const existing = await ownedCheckoutStatus(req.scope, body.cart_id, proof);
    if (existing.status !== "pending") return res.json(existing);
    const env = server.env || process.env;
    return res.json(
      await submitOwnedCheckout(
        req.scope,
        body.cart_id,
        proof,
        server.installationOptions || admissionInstallationOptions(env),
        server.locationId || env.NOWPAYMENTS_CHECKOUT_STOCK_LOCATION_ID || "",
        env,
      ),
    );
  } catch (error) {
    if (error instanceof CheckoutOwnerUnavailable)
      return res.status(403).json({ status: "unavailable" });
    // Fixed output only: no provider response, credential, capability, raw order/cart or SQL text.
    return res.status(409).json({ status: "review" });
  }
}
