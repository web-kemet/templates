import { createHash } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules, MedusaError } from "@medusajs/framework/utils";
import { ledger } from "./payment-ledger";

// Deliberately false: no environment variable alone can activate this release.
export const checkoutCoordinationReleaseAccepted: boolean = false;
export function checkoutCoordinationEnabled() {
  return (
    checkoutCoordinationReleaseAccepted &&
    process.env.NOWPAYMENTS_CHECKOUT_COORDINATION_ENABLED === "true"
  );
}
export function checkoutConflict(): never {
  throw new MedusaError(
    MedusaError.Types.CONFLICT,
    "Checkout requires payment reconciliation before changes or retry",
  );
}
export function checkoutHash(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
// Conservative development boundary: ALL Store writes serialize together. This
// avoids unmapped nested cart/collection routes bypassing a per-cart lock. Replace
// only after audited route coverage/load acceptance, not for apparent speed.
export async function withCheckoutWriteLock<T>(
  scope: MedusaContainer,
  work: (signal?: AbortSignal) => Promise<T>,
): Promise<T> {
  if (!process.env.REDIS_URL)
    throw new Error("Checkout requires shared Redis locking");
  return scope.resolve(Modules.LOCKING).execute(
    "commerce:store-write-coordination:v1",
    async (signal?: AbortSignal) => {
      signal?.throwIfAborted();
      const result = await work(signal);
      signal?.throwIfAborted();
      return result;
    },
    { timeout: 5, expire: 120 },
  );
}
export async function assertCartNotFrozen(
  scope: MedusaContainer,
  cartId: string,
) {
  if (!/^cart_[A-Za-z0-9]+$/.test(cartId)) checkoutConflict();
  const rows = await ledger(scope).listGatewayCheckouts(
    { cart_id: cartId },
    { take: 1 },
  );
  if (rows.length) checkoutConflict();
}
