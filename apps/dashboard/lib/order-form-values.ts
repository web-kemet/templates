// Transport preflight only. Native revision, ownership, allocation and state checks remain authoritative.
export function orderFormText(form: FormData, key: string, max = 128) {
  const raw = form.get(key);
  if (
    form.getAll(key).length !== 1 ||
    typeof raw !== "string" ||
    raw.length > max ||
    /[\u0000-\u001f\u007f]/.test(raw)
  )
    throw Error("Invalid order form value");
  return raw;
}
function lineId(raw: unknown): string {
  if (typeof raw !== "string" || !/^ordli_[A-Za-z0-9]{1,100}$/.test(raw))
    throw Error("Invalid line");
  return raw;
}
function quantity(raw: unknown, zero = false): number {
  if (typeof raw !== "string" || !/^(0|[1-9][0-9]{0,6})$/.test(raw))
    throw Error("Invalid quantity");
  const n = Number(raw);
  if (n > 1000000 || n < (zero ? 0 : 1)) throw Error("Invalid quantity");
  return n;
}
function uniqueItems<T extends { line_item_id: string }>(items: T[]) {
  if (
    items.length < 1 ||
    items.length > 100 ||
    new Set(items.map((i) => i.line_item_id)).size !== items.length
  )
    throw Error("Invalid selected lines");
  return items;
}
export function selectedShipmentItems(form: FormData) {
  const ids = form.getAll("line_item_id"),
    quantities = form.getAll("quantity");
  if (ids.length < 1 || ids.length > 100 || ids.length !== quantities.length)
    throw Error("Invalid selection");
  const items = uniqueItems(
    ids.map((id, i) => ({
      line_item_id: lineId(id),
      quantity: quantity(quantities[i], true),
    })),
  );
  return uniqueItems(items.filter((i) => i.quantity > 0));
}
export function physicalReturnItems(form: FormData) {
  const action = orderFormText(form, "action", 16);
  if (!["request", "approve", "reject", "inspect"].includes(action))
    throw Error("Invalid return action");
  if (action === "request")
    return {
      action,
      items: [
        {
          line_item_id: lineId(orderFormText(form, "line_item_id", 106)),
          quantity: quantity(orderFormText(form, "quantity", 7)),
        },
      ],
    };
  // Only existing line/quantity pairs are accepted from the hidden snapshot. Never spread arbitrary JSON.
  const rows: unknown = JSON.parse(orderFormText(form, "items", 16000));
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 100)
    throw Error("Invalid return lines");
  const items = uniqueItems(
    rows.map((row) => {
      if (
        !row ||
        typeof row !== "object" ||
        Array.isArray(row) ||
        Object.keys(row).sort().join() !== "line_item_id,quantity" ||
        !Number.isSafeInteger(row.quantity) ||
        row.quantity < 1 ||
        row.quantity > 1000000
      )
        throw Error("Invalid return line");
      const id = lineId(row.line_item_id);
      const item = { line_item_id: id, quantity: Number(row.quantity) };
      if (action !== "inspect") return item;
      const restockable = quantity(
          orderFormText(form, `restockable_${id}`, 7),
          true,
        ),
        damaged = quantity(orderFormText(form, `damaged_${id}`, 7), true);
      if (restockable + damaged !== item.quantity)
        throw Error("Inspection quantities must reconcile");
      return { ...item, restockable, damaged };
    }),
  );
  return { action, items };
}
