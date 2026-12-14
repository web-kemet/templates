import { AsyncLocalStorage } from "node:async_hooks";
import type { MedusaContainer } from "@medusajs/framework/types";
import {
  assertCartNotFrozen,
  checkoutConflict,
  withCheckoutWriteLock,
} from "./checkout-coordination";
import { withCheckoutWriteBarrier } from "./checkout-write-barrier";
const admission = new AsyncLocalStorage<{
  cartId: string;
  signal?: AbortSignal;
  active: boolean;
}>();
/** First-party script/job entry point. Never wrap a task that outlives the awaited promise. */
export async function withInternalCartWrite<T>(
  scope: MedusaContainer,
  cartId: string,
  work: (signal?: AbortSignal) => Promise<T>,
): Promise<T> {
  if (admission.getStore()) checkoutConflict(); // No cross-cart or implicit reentrant admission.
  return withCheckoutWriteLock(scope, cartId, (signal) =>
    withCheckoutWriteBarrier(scope, cartId, signal, async (dispatch) => {
      await assertCartNotFrozen(scope, cartId);
      const owner = { cartId, signal, active: true };
      return admission.run(owner, async () => {
        try {
          dispatch();
          return await work(signal);
        } finally {
          owner.active = false;
        }
      });
    }),
  );
}
/** Guard required immediately before each cooperating internal mutation. */
export function assertInternalCartAdmission(cartId: string) {
  const owner = admission.getStore();
  if (!owner || !owner.active || owner.cartId !== cartId) checkoutConflict();
  owner.signal?.throwIfAborted();
}
/** Demo/setup scripts must not become a live payment-era background writer. */
export function assertDemoMaintenanceOnly(
  env: NodeJS.ProcessEnv = process.env,
) {
  if (
    env.NODE_ENV === "production" ||
    [
      "NOWPAYMENTS_CHECKOUT_COORDINATION_ENABLED",
      "NOWPAYMENTS_IPN_INBOX_ENABLED",
      "NOWPAYMENTS_RECONCILIATION_ENABLED",
      "NOWPAYMENTS_RECOVERY_ENABLED",
    ].some((k) => env[k] === "true")
  )
    throw Error(
      "Demo/setup writes are forbidden while production/payment processing is configured",
    );
}
