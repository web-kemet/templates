/** Exact integer arithmetic only. Caller must derive allocations from immutable native evidence. */
export function refundMinor(value: unknown): bigint {
  if (
    typeof value !== "string" ||
    value.length > 40 ||
    !/^(0|[1-9][0-9]*)(\.[0-9]{1,2})?$/.test(value)
  )
    throw Error("Exact original-currency amount required");
  const [whole, fraction = ""] = value.split(".");
  const n = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  if (n > 9007199254740991n)
    throw Error("Refund amount exceeds supported bounds");
  return n;
}
export function refundMajor(minor: bigint): string {
  if (minor < 0n || minor > 9007199254740991n)
    throw Error("Invalid refund minor units");
  return `${minor / 100n}.${String(minor % 100n).padStart(2, "0")}`;
}
type Line = { line_item_id: string; quantity: number; net_minor: string };
type Selection = { line_item_id: string; quantity: number };
type Prior = { line_item_id: string; quantity: number; amount_minor: string };
function units(n: number) {
  if (!Number.isSafeInteger(n) || n < 0 || n > 1000000)
    throw Error("Invalid refund units");
  return BigInt(n);
}
function integer(v: string) {
  if (
    typeof v !== "string" ||
    !/^(0|[1-9][0-9]{0,15})$/.test(v) ||
    BigInt(v) > 9007199254740991n
  )
    throw Error("Invalid refund allocation");
  return BigInt(v);
}
/** Prior includes all reserved/in-flight/unknown/refunded units; unknown outcomes NEVER release capacity. */
export function allocatePartialRefund(input: {
  currency: string;
  captured_minor: string;
  other_reserved_minor: string;
  lines: Line[];
  selection: Selection[];
  prior: Prior[];
}) {
  if (
    !["usd", "eur", "sar", "try", "gbp"].includes(input.currency) ||
    !Array.isArray(input.lines) ||
    input.lines.length < 1 ||
    input.lines.length > 100 ||
    !Array.isArray(input.selection) ||
    input.selection.length < 1 ||
    input.selection.length > 100 ||
    !Array.isArray(input.prior) ||
    input.prior.length > 10000
  )
    throw Error("Unsupported partial refund allocation");
  const captured = integer(input.captured_minor),
    other = integer(input.other_reserved_minor);
  if (captured === 0n) throw Error("Captured payment required");
  const lines = new Map<
    string,
    { quantity: bigint; net: bigint; used: bigint; reserved: bigint }
  >();
  for (const l of input.lines) {
    if (
      !/^ordli_[A-Za-z0-9]{1,100}$/.test(l.line_item_id) ||
      lines.has(l.line_item_id) ||
      l.quantity === 0
    )
      throw Error("Invalid original refund line");
    lines.set(l.line_item_id, {
      quantity: units(l.quantity),
      net: integer(l.net_minor),
      used: 0n,
      reserved: 0n,
    });
  }
  if ([...lines.values()].reduce((n, l) => n + l.net, 0n) > captured)
    throw Error("Original line allocation exceeds capture");
  for (const p of input.prior) {
    const l = lines.get(p.line_item_id);
    if (!l || p.quantity === 0) throw Error("Unknown prior refund allocation");
    l.used += units(p.quantity);
    l.reserved += integer(p.amount_minor);
  }
  for (const l of lines.values())
    if (l.used > l.quantity || l.reserved !== (l.net * l.used) / l.quantity)
      throw Error("Prior refund allocation mismatch");
  const seen = new Set<string>();
  let total = 0n;
  const items = input.selection
    .map((s) => {
      const l = lines.get(s.line_item_id),
        quantity = units(s.quantity);
      if (
        !l ||
        quantity === 0n ||
        seen.has(s.line_item_id) ||
        l.used + quantity > l.quantity
      )
        throw Error("Refund exceeds remaining original units");
      seen.add(s.line_item_id);
      // Prefix allocation: rounding belongs to the final units, not each command.
      const amount = (l.net * (l.used + quantity)) / l.quantity - l.reserved;
      total += amount;
      return {
        line_item_id: s.line_item_id,
        quantity: s.quantity,
        amount_minor: String(amount),
      };
    })
    .sort((a, b) => a.line_item_id.localeCompare(b.line_item_id));
  const reserved = [...lines.values()].reduce((n, l) => n + l.reserved, other);
  if (total === 0n || total + reserved > captured)
    throw Error("Refund exceeds captured balance");
  return {
    currency: input.currency,
    amount_minor: String(total),
    amount: refundMajor(total),
    remaining_minor: String(captured - reserved - total),
    items,
  };
}
