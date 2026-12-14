import { checkoutCartLane } from "./checkout-lane";
import { randomUUID } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ledger } from "./payment-ledger";
import { checkoutConflict } from "./checkout-coordination";

/**
 * Not a lease: occupied database slot NEVER times out. Redis is only a queue.
 * A dispatch that throws or loses its signal retains that cart's slot indefinitely
 * pending operator reconciliation. No generic takeover/unlock API is offered;
 * gated maintenance can only release verified, already-recorded finished completion.
 */
export async function withCheckoutWriteBarrier<T>(
  scope: MedusaContainer,
  cartId: string,
  signal: AbortSignal | undefined,
  work: (dispatched: () => void) => Promise<T>,
): Promise<T> {
  const slot = checkoutCartLane(cartId);
  const service = ledger(scope);
  const id = `gwb_${randomUUID().replace(/-/g, "")}`;
  signal?.throwIfAborted();
  // Atomic unique-slot insertion is the authority, not a check-then-set or Redis TTL.
  try {
    await service.createGatewayWriteBarriers({
      id,
      slot,
      state: "active",
    });
  } catch {
    checkoutConflict();
  }
  let dispatched = false;
  try {
    signal?.throwIfAborted();
    const result = await work(() => {
      signal?.throwIfAborted();
      dispatched = true;
    });
    signal?.throwIfAborted();
    // Release exactly this owner's row; never clear somebody else's occupied slot.
    await service.updateGatewayWriteBarriers({
      id,
      slot: null,
      state: "finished",
    });
    return result;
  } catch (error) {
    try {
      if (dispatched) {
        await service.updateGatewayWriteBarriers({ id, state: "uncertain" });
      } else {
        // No downstream native workflow has started. Safe to release on validation errors.
        await service.updateGatewayWriteBarriers({
          id,
          slot: null,
          state: "finished",
        });
      }
    } catch {
      /* Any uncertain database acknowledgement leaves the slot fail-closed. */
    }
    throw error;
  }
}
