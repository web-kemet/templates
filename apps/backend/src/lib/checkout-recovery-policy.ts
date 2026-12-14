/** A narrow repair: release only an uncertain admission row AFTER recorded success.
 * Never authorizes a payment, resumes a workflow, adopts an order, or unfreezes a cart. */
export function recordedBarrierReleaseAllowed(
  input: {
    checkoutCount: number;
    completionCount: number;
    barrierCount: number;
    linkCount: number;
    deleted: boolean;
    completionState: string;
    barrierState: string;
    orderVerified: boolean;
    completionUpdated: unknown;
    barrierUpdated: unknown;
  },
  now = Date.now(),
) {
  const stamp = (v: unknown) =>
    v instanceof Date
      ? v.getTime()
      : typeof v === "string"
        ? Date.parse(v)
        : NaN;
  const c = stamp(input.completionUpdated),
    b = stamp(input.barrierUpdated);
  return (
    input.checkoutCount === 1 &&
    input.completionCount === 1 &&
    input.barrierCount === 1 &&
    input.linkCount === 1 &&
    !input.deleted &&
    input.completionState === "finished" &&
    input.barrierState === "uncertain" &&
    input.orderVerified &&
    Number.isFinite(c) &&
    Number.isFinite(b) &&
    now - c >= 600000 &&
    now - b >= 600000
  );
}
