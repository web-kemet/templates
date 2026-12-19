/** Pure, fail-closed command-scoped evidence. Never infer success from aggregate refunded amount. */
export type PartialRefundIdentity = {
  command_id: string;
  amount_minor: number;
};
export function stripePartialRefundEvidence(input: {
  payment_id: string;
  captured_minor: number;
  currency: string;
  target: PartialRefundIdentity;
  prior: PartialRefundIdentity[];
  payment: unknown;
  refunds: unknown;
}) {
  const review = { state: "review_required" as const, reference: "" };
  const identity = (v: PartialRefundIdentity) =>
    !!v &&
    /^mpfr_[a-f0-9]{64}$/.test(v.command_id) &&
    Number.isSafeInteger(v.amount_minor) &&
    v.amount_minor > 0 &&
    v.amount_minor <= input.captured_minor;
  if (
    !/^pi_[A-Za-z0-9]+$/.test(input.payment_id) ||
    !Number.isSafeInteger(input.captured_minor) ||
    input.captured_minor <= 0 ||
    !["usd", "eur", "sar", "try", "gbp"].includes(input.currency) ||
    !identity(input.target) ||
    !Array.isArray(input.prior) ||
    input.prior.length > 99 ||
    input.prior.some((p) => !identity(p))
  )
    throw Error("Invalid original partial refund identity");
  const expected = new Map<string, number>();
  for (const p of [...input.prior, input.target]) {
    if (expected.has(p.command_id))
      throw Error("Duplicate partial refund identity");
    expected.set(p.command_id, p.amount_minor);
  }
  if (
    [...expected.values()].reduce((a, b) => a + BigInt(b), 0n) >
    BigInt(input.captured_minor)
  )
    throw Error("Partial refund reservations exceed capture");
  const p = input.payment as any,
    r = input.refunds as any;
  if (
    !p ||
    p.id !== input.payment_id ||
    p.livemode !== false ||
    p.currency !== input.currency ||
    p.amount_received !== input.captured_minor ||
    p.status !== "succeeded" ||
    !r ||
    !Array.isArray(r.data) ||
    r.has_more !== false ||
    r.data.length > 100
  )
    return review;
  const seen = new Set<string>(),
    ids = new Set<string>();
  let target: any;
  let sum = 0n;
  for (const refund of r.data) {
    if (
      !refund ||
      typeof refund.id !== "string" ||
      !/^re_[A-Za-z0-9]+$/.test(refund.id) ||
      ids.has(refund.id) ||
      refund.livemode !== false ||
      refund.payment_intent !== input.payment_id ||
      refund.currency !== input.currency ||
      !Number.isSafeInteger(refund.amount) ||
      refund.amount <= 0
    )
      return review;
    const command = refund.metadata?.merchant_partial_refund_id;
    if (
      typeof command !== "string" ||
      !expected.has(command) ||
      seen.has(command) ||
      expected.get(command) !== refund.amount
    )
      return review;
    seen.add(command);
    ids.add(refund.id);
    sum += BigInt(refund.amount);
    if (sum > BigInt(input.captured_minor)) return review;
    if (command === input.target.command_id) target = refund;
    else if (refund.status !== "succeeded") return review;
  }
  // Missing prior receipts also require review: a partial list cannot prove a safe balance.
  if (input.prior.some((p) => !seen.has(p.command_id))) return review;
  if (!target) return { state: "none" as const, reference: "" };
  return {
    state:
      target.status === "succeeded"
        ? ("succeeded" as const)
        : target.status === "pending"
          ? ("pending" as const)
          : ("review_required" as const),
    reference: target.id,
  };
}
