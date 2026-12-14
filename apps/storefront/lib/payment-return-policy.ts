export type PaymentReturn = {
  status:
    | "disabled"
    | "missing"
    | "pending"
    | "review"
    | "unavailable"
    | "order";
  order?: {
    display_id: number;
    total: number;
    currency_code: string;
    details?: {
      items: {
        title: string;
        variant: string | null;
        quantity: number;
        unit_price: number;
        total: number;
      }[];
      items_truncated: boolean;
      subtotal: number;
      shipping_total: number;
      tax_total: number;
      discount_total: number;
    } | null;
  };
};

function record(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}
function amount(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= Number.MAX_SAFE_INTEGER
  );
}
/** The HTTP generic type is not runtime validation; fail closed on malformed success. */
export function parsePaymentReturn(value: unknown): PaymentReturn {
  if (!record(value)) return { status: "unavailable" };
  if (value.status !== "order") {
    const status = value.status;
    if (
      status === "disabled" ||
      status === "missing" ||
      status === "pending" ||
      status === "review" ||
      status === "unavailable"
    )
      return { status };
    return { status: "unavailable" };
  }
  const order = value.order;
  if (
    !record(order) ||
    typeof order.display_id !== "number" ||
    !Number.isSafeInteger(order.display_id) ||
    order.display_id <= 0 ||
    !amount(order.total) ||
    typeof order.currency_code !== "string" ||
    !/^[a-z]{3}$/.test(order.currency_code)
  )
    return { status: "unavailable" };
  const result: PaymentReturn = {
    status: "order",
    order: {
      display_id: order.display_id,
      total: order.total,
      currency_code: order.currency_code,
      details: null,
    },
  };
  const details = order.details;
  if (
    !record(details) ||
    !Array.isArray(details.items) ||
    !details.items.length ||
    details.items.length > 100 ||
    typeof details.items_truncated !== "boolean" ||
    !amount(details.subtotal) ||
    !amount(details.shipping_total) ||
    !amount(details.tax_total) ||
    !amount(details.discount_total)
  )
    return result;
  const items: NonNullable<
    NonNullable<PaymentReturn["order"]>["details"]
  >["items"] = [];
  for (const item of details.items) {
    if (
      !record(item) ||
      typeof item.title !== "string" ||
      !item.title.trim() ||
      item.title.length > 240 ||
      (item.variant !== null &&
        (typeof item.variant !== "string" || item.variant.length > 160)) ||
      typeof item.quantity !== "number" ||
      !Number.isSafeInteger(item.quantity) ||
      item.quantity < 1 ||
      !amount(item.unit_price) ||
      !amount(item.total)
    )
      return result;
    items.push({
      title: item.title,
      variant: item.variant,
      quantity: item.quantity,
      unit_price: item.unit_price,
      total: item.total,
    });
  }
  result.order!.details = {
    items,
    items_truncated: details.items_truncated,
    subtotal: details.subtotal,
    shipping_total: details.shipping_total,
    tax_total: details.tax_total,
    discount_total: details.discount_total,
  };
  return result;
}
