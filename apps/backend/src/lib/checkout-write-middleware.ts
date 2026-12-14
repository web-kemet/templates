import { withCheckoutWriteBarrier } from "./checkout-write-barrier";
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
  if (
    !checkoutCoordinationReleaseAccepted ||
    req.originalUrl.split("?")[0] === "/store/nowpayments/handoff"
  )
    return next();
  try {
    await withCheckoutWriteLock(req.scope, async (signal) =>
      withCheckoutWriteBarrier(req.scope, signal, async (markDispatched) => {
        const path = decodeURIComponent(req.originalUrl.split("?")[0]).replace(
          /\/+/g,
          "/",
        );
        const cart = path.match(
          /^\/store\/carts\/(cart_[A-Za-z0-9]+)(?:\/|$)/,
        )?.[1];
        if (cart) await assertCartNotFrozen(req.scope, cart);
        const body = req.body as Record<string, unknown> | undefined;
        if (
          path === "/store/payment-collections" &&
          typeof body?.cart_id === "string"
        )
          await assertCartNotFrozen(req.scope, body.cart_id);
        // NOWPayments session creation must go through the durable coordinator only.
        if (
          typeof body?.provider_id === "string" &&
          body.provider_id.startsWith("pp_nowpayments_")
        )
          checkoutConflict();
        const collection = path.match(
          /^\/store\/payment-collections\/(pay_col_[A-Za-z0-9]+)(?:\/|$)/,
        )?.[1];
        if (collection) {
          const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
          const { data } = await query.graph({
            entity: "cart_payment_collection",
            fields: ["cart_id"],
            filters: { payment_collection_id: collection },
          });
          // Unknown/unlinked collections cannot mutate through this checkout boundary.
          if (data.length !== 1 || !data[0].cart_id) checkoutConflict();
          await assertCartNotFrozen(req.scope, data[0].cart_id);
        }
        signal?.throwIfAborted();
        // Keep the lock until the native route has actually responded, not just next().
        await new Promise<void>((resolve, reject) => {
          const done = () => {
            cleanup();
            resolve();
          };
          const aborted = () => {
            cleanup();
            reject(new Error("Store write lock lost"));
          };
          const cleanup = () => {
            clearTimeout(timer);
            res.off("finish", done);
            signal?.removeEventListener("abort", aborted);
          };
          const timer = setTimeout(aborted, 90000);
          res.once("finish", done);
          signal?.addEventListener("abort", aborted, { once: true });
          markDispatched();
          next();
        });
      }),
    );
  } catch (error) {
    if (!res.headersSent) next(error);
  }
}
