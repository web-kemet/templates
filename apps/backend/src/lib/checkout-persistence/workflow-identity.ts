import { createHash } from "node:crypto";
/** Reconciliation identity only; never a license to retry native completion. */
export function checkoutCompletionWorkflowId(cartId: string) {
  if (!/^cart_[A-Za-z0-9]+$/.test(cartId))
    throw Error("Invalid completion cart identity");
  return `np_complete_${createHash("sha256").update(`nowpayments-completion-v1:${cartId}`).digest("hex")}`;
}
