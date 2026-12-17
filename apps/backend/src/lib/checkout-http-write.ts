import type {
  MedusaRequest,
  MedusaResponse,
  MedusaNextFunction,
} from "@medusajs/framework/http";
import { withCheckoutWriteBarrier } from "./checkout-write-barrier";
import {
  assertCartNotFrozen,
  withCheckoutWriteLock,
  checkoutCoordinationReleaseAccepted,
} from "./checkout-coordination";
/** Shared Store/admin HTTP lifecycle. Internal native workflows do not reenter it. */
export async function guardedCartHttpWrite(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
  cartId: string,
  revalidate?: () => Promise<void>,
) {
  const admitted = async (signal?: AbortSignal) =>
    withCheckoutWriteBarrier(req.scope, cartId, signal, async (dispatch) => {
      await revalidate?.();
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
        const closed = () => {
          if (!res.writableFinished) aborted();
        };
        const cleanup = () => {
          clearTimeout(timer);
          res.off("finish", done);
          res.off("close", closed);
          signal?.removeEventListener("abort", aborted);
        };
        const timer = setTimeout(aborted, 90000);
        res.once("finish", done);
        res.once("close", closed);
        signal?.addEventListener("abort", aborted, { once: true });
        try {
          dispatch();
          next();
        } catch (error) {
          cleanup();
          reject(error);
        }
      });
    });
  // The unique durable database slot is the admission authority. iyzico's test
  // path rejects contention rather than relying on Redis/lease takeover.
  if (
    (process.env.IYZICO_NATIVE_TEST_CHECKOUT_ENABLED === "true" ||
      process.env.MERCHANT_TEST_CHECKOUT_ENABLED === "true") &&
    !checkoutCoordinationReleaseAccepted
  )
    await admitted();
  else await withCheckoutWriteLock(req.scope, cartId, admitted);
}
