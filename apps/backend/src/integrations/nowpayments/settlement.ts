/** Exact nonnegative decimal arithmetic; never silently round crypto amounts. */
function decimal(
  value: unknown,
): { units: bigint; scale: number; text: string } | null {
  const text =
    typeof value === "string"
      ? value
      : typeof value === "number" && Number.isSafeInteger(value) && value >= 0
        ? String(value)
        : "";
  if (!text || text.length > 128) return null;
  const match = /^(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d{1,3}))?$/.exec(text);
  if (!match) return null;
  const exponent = Number(match[3] || 0);
  if (Math.abs(exponent) > 36) return null;
  let scale = (match[2] || "").length - exponent;
  let digits = match[1] + (match[2] || "");
  if (scale < 0) {
    digits += "0".repeat(-scale);
    scale = 0;
  }
  if (scale > 36 || digits.length > 100) return null;
  let units = BigInt(digits);
  while (scale > 0 && units % 10n === 0n) {
    units /= 10n;
    scale--;
  }
  const padded = units.toString().padStart(scale + 1, "0");
  const canonical = scale
    ? `${padded.slice(0, -scale)}.${padded.slice(-scale)}`
    : padded;
  return { units, scale, text: canonical };
}
export function canonicalCryptoAmount(value: unknown): string | null {
  return decimal(value)?.text ?? null;
}
export function compareCryptoAmounts(
  a: unknown,
  b: unknown,
): -1 | 0 | 1 | null {
  const left = decimal(a),
    right = decimal(b);
  if (!left || !right) return null;
  const scale = Math.max(left.scale, right.scale);
  const l = left.units * 10n ** BigInt(scale - left.scale),
    r = right.units * 10n ** BigInt(scale - right.scale);
  return l === r ? 0 : l < r ? -1 : 1;
}
export type SettlementDecision = {
  policy: "exact-finished-v1";
  decision: "pending" | "candidate" | "blocked" | "needs_review";
  reason: string;
  quoted_amount: string | null;
  paid_amount: string | null;
};
/** Only a classification of fresh, ownership-checked provider data, never authorization. */
export function nowpaymentsSettlement(
  status: string,
  quote: unknown,
  paid: unknown,
): SettlementDecision {
  const result = (
    decision: SettlementDecision["decision"],
    reason: string,
  ): SettlementDecision => ({
    policy: "exact-finished-v1",
    decision,
    reason,
    quoted_amount: canonicalCryptoAmount(quote),
    paid_amount: canonicalCryptoAmount(paid),
  });
  if (status === "refunded") return result("blocked", "payment_refunded");
  if (status === "failed") return result("blocked", "payment_failed");
  if (status === "expired") return result("blocked", "payment_expired");
  if (status === "partially_paid")
    return result("needs_review", "partial_payment");
  if (["waiting", "confirming", "confirmed", "sending"].includes(status))
    return result("pending", "awaiting_finished");
  if (status !== "finished")
    return result("needs_review", "unsupported_status");
  const comparison = compareCryptoAmounts(paid, quote);
  if (comparison === null || compareCryptoAmounts(quote, "0") !== 1)
    return result("needs_review", "invalid_or_missing_amount");
  if (comparison < 0) return result("needs_review", "underpayment");
  if (comparison > 0) return result("needs_review", "overpayment");
  return result("candidate", "exact_amount_finished");
}
