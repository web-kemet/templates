import { merchantCheckoutInstallation } from "./payment-connection/merchant-checkout";
import { iyzicoBridgeAuthenticated } from "./native-iyzico-configuration";
import { assertNativeIyzicoOwner } from "./native-iyzico-checkout";
import { guardedCartHttpWrite } from "./checkout-http-write";
import type { MedusaContainer } from "@medusajs/framework/types";
import { checkoutWriteTarget } from "./checkout-lane";
import type {
  MedusaRequest,
  MedusaResponse,
  MedusaNextFunction,
} from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  checkoutConflict,
  checkoutCoordinationReleaseAccepted,
} from "./checkout-coordination";

export async function checkoutWriteMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) {
  if (
    !checkoutCoordinationReleaseAccepted &&
    process.env.IYZICO_NATIVE_TEST_CHECKOUT_ENABLED !== "true" &&
    process.env.MERCHANT_TEST_CHECKOUT_ENABLED !== "true"
  )
    return next();
  try {
    const target = checkoutWriteTarget(req.originalUrl, req.body);
    if (target.kind === "handoff") return next(); // Route acquires the SAME cart lane itself.
    const body = req.body as Record<string, unknown> | undefined;
    if (
      process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true" &&
      body &&
      Object.prototype.hasOwnProperty.call(body, "provider_id")
    ) {
      // No system/manual/deployment fallback and no caller-supplied session data.
      if (
        typeof body.provider_id !== "string" ||
        !["pp_stripe_stripe", "pp_moyasar_moyasar"].includes(
          String(body.provider_id),
        ) ||
        Object.keys(body).join() !== "provider_id"
      )
        checkoutConflict();
    }
    if (
      typeof body?.provider_id === "string" &&
      (body.provider_id.startsWith("pp_nowpayments_") ||
        body.provider_id === "pp_iyzico_iyzico")
    )
      checkoutConflict();
    if (target.kind === "unrelated") return next();
    const cartId =
      target.kind === "cart"
        ? target.cartId
        : await checkoutCollectionCart(req.scope, target.collectionId);
    await guardedCartHttpWrite(req, res, next, cartId, async () => {
      if (process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true") {
        const config = merchantCheckoutInstallation(),
          capability = req.headers["x-checkout-owner"];
        if (
          !iyzicoBridgeAuthenticated(
            req.headers["x-checkout-bridge"],
            config.bridgeSecret,
          ) ||
          typeof capability !== "string"
        )
          checkoutConflict();
        await assertNativeIyzicoOwner(req.scope, cartId, {
          capability,
          customerId:
            (req as unknown as { auth_context?: { actor_id?: string } })
              .auth_context?.actor_id || null,
        });
      }
      if (
        target.kind === "collection" &&
        (await checkoutCollectionCart(req.scope, target.collectionId)) !==
          cartId
      )
        checkoutConflict();
    });
  } catch (error) {
    if (!res.headersSent && !res.destroyed) next(error);
  }
}

/** Collection-derived cart identity is resolved again inside the admitted lane. */
export async function checkoutCollectionCart(
  scope: MedusaContainer,
  collectionId: string,
) {
  if (!/^pay_col_[A-Za-z0-9]+$/.test(collectionId)) checkoutConflict();
  const query = scope.resolve(ContainerRegistrationKeys.QUERY);
  const { data } = await query.graph({
    entity: "cart_payment_collection",
    fields: ["cart_id"],
    filters: { payment_collection_id: collectionId },
  });
  if (
    data.length !== 1 ||
    !data[0].cart_id ||
    !/^cart_[A-Za-z0-9]+$/.test(data[0].cart_id)
  )
    checkoutConflict();
  return data[0].cart_id;
}
