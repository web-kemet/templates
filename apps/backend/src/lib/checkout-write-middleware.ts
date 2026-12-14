import type { MedusaContainer } from "@medusajs/framework/types";
import { withCheckoutWriteBarrier } from "./checkout-write-barrier";
import { checkoutWriteTarget } from "./checkout-lane";
import type {
  MedusaRequest,
  MedusaResponse,
  MedusaNextFunction,
} from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  assertCartNotFrozen,
  checkoutConflict,
  checkoutCoordinationReleaseAccepted,
  withCheckoutWriteLock,
} from "./checkout-coordination";

export async function checkoutWriteMiddleware(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) {
  if (!checkoutCoordinationReleaseAccepted) return next();
  try {
    const target = checkoutWriteTarget(req.originalUrl, req.body);
    if (target.kind === "handoff") return next(); // Route acquires the SAME cart lane itself.
    const body = req.body as Record<string, unknown> | undefined;
    if (
      typeof body?.provider_id === "string" &&
      body.provider_id.startsWith("pp_nowpayments_")
    )
      checkoutConflict();
    if (target.kind === "unrelated") return next();
    const cartId =
      target.kind === "cart"
        ? target.cartId
        : await checkoutCollectionCart(req.scope, target.collectionId);
    await withCheckoutWriteLock(req.scope, cartId, async (signal) =>
      withCheckoutWriteBarrier(
        req.scope,
        cartId,
        signal,
        async (markDispatched) => {
          // Collection ownership must still be the same after waiting for admission.
          if (
            target.kind === "collection" &&
            (await checkoutCollectionCart(req.scope, target.collectionId)) !==
              cartId
          )
            checkoutConflict();
          await assertCartNotFrozen(req.scope, cartId);
          signal?.throwIfAborted();
          await new Promise<void>((resolve, reject) => {
            const done = () => {
              cleanup();
              resolve();
            };
            const aborted = () => {
              cleanup();
              reject(new Error("Cart write became uncertain"));
            };
            const cleanup = () => {
              clearTimeout(timer);
              res.off("finish", done);
              res.off("close", closed);
              signal?.removeEventListener("abort", aborted);
            };
            // close without finish is uncertainty, never successful completion.
            const closed = () => {
              if (!res.writableFinished) aborted();
            };
            const timer = setTimeout(aborted, 90000);
            res.once("finish", done);
            res.once("close", closed);
            signal?.addEventListener("abort", aborted, { once: true });
            try {
              markDispatched();
              next();
            } catch (error) {
              cleanup();
              reject(error);
            }
          });
        },
      ),
    );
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
