/** Display-only native order projection. Never calculates a settlement/tax invoice. */
function record(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
export function orderDisplayAmount(value: unknown): number | null {
  if (
    typeof value !== "number" &&
    (typeof value !== "string" || !/^[0-9]+(?:\.[0-9]+)?$/.test(value))
  )
    return null;
  const number = Number(value);
  return Number.isFinite(number) &&
    number >= 0 &&
    number <= Number.MAX_SAFE_INTEGER
    ? number
    : null;
}
export function orderSummaryDetails(order: unknown) {
  if (!record(order) || !Array.isArray(order.items)) return null;
  const subtotal = orderDisplayAmount(order.subtotal),
    shipping = orderDisplayAmount(order.shipping_total),
    tax = orderDisplayAmount(order.tax_total),
    discount = orderDisplayAmount(order.discount_total);
  if (
    subtotal === null ||
    shipping === null ||
    tax === null ||
    discount === null
  )
    return null;
  const items: {
    title: string;
    variant: string | null;
    quantity: number;
    unit_price: number;
    total: number;
  }[] = [];
  for (const raw of order.items.slice(0, 100)) {
    if (
      !record(raw) ||
      typeof raw.title !== "string" ||
      !raw.title.trim() ||
      typeof raw.quantity !== "number" ||
      !Number.isSafeInteger(raw.quantity) ||
      raw.quantity < 1
    )
      return null;
    const unit = orderDisplayAmount(raw.unit_price),
      total = orderDisplayAmount(raw.total);
    if (unit === null || total === null) return null;
    items.push({
      title: raw.title.slice(0, 240),
      variant:
        typeof raw.variant_title === "string"
          ? raw.variant_title.slice(0, 160)
          : null,
      quantity: raw.quantity,
      unit_price: unit,
      total,
    });
  }
  if (!items.length) return null;
  return {
    items,
    items_truncated: order.items.length > 100,
    subtotal,
    shipping_total: shipping,
    tax_total: tax,
    discount_total: discount,
  };
}

export function orderDisplayId(value: unknown): number | null {
  if (
    typeof value !== "number" &&
    (typeof value !== "string" || !/^[1-9][0-9]*$/.test(value))
  )
    return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
