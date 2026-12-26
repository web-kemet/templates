import { createHash } from "node:crypto";

export type FiscalLine = {
  id: string;
  quantity: number;
  net_minor: string;
  tax_minor: string;
};
export type FiscalParty = {
  name: string;
  vat_number?: string;
  address: string;
};
export type SandboxFiscalSnapshot = {
  schema: 1;
  purpose: "sandbox_preparation_not_issued";
  currency: "sar";
  supplier: FiscalParty;
  buyer?: FiscalParty;
  lines: FiscalLine[];
  net_minor: string;
  tax_minor: string;
  gross_minor: string;
};
const failure = () => {
  throw Error("Invalid sandbox fiscal snapshot");
};
function object(
  value: unknown,
  required: string[],
  optional: string[] = [],
): Record<string, unknown> {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  )
    return failure();
  const row = value as Record<string, unknown>;
  if (
    required.some((key) => !Object.prototype.hasOwnProperty.call(row, key)) ||
    Object.keys(row).some((key) => ![...required, ...optional].includes(key))
  )
    return failure();
  return row;
}
function text(value: unknown, max: number): string {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value !== value.trim() ||
    value.length > max ||
    /[\x00-\x1f\x7f]/.test(value)
  )
    return failure();
  return value;
}
export function fiscalMinor(value: unknown): bigint {
  if (typeof value !== "string" || !/^(0|[1-9][0-9]{0,14})$/.test(value))
    return failure();
  return BigInt(value);
}
function party(value: unknown, supplier = false): FiscalParty {
  const row = object(value, ["name", "address"], ["vat_number"]);
  const result: FiscalParty = {
    name: text(row.name, 200),
    address: text(row.address, 1000),
  };
  if (supplier || row.vat_number !== undefined) {
    if (
      typeof row.vat_number !== "string" ||
      !/^3[0-9]{13}3$/.test(row.vat_number)
    )
      return failure();
    result.vat_number = row.vat_number;
  }
  return result;
}
/** Exact paid allocations supplied by a trusted order adapter; no floating-point tax recalculation. */
export function sandboxFiscalSnapshot(raw: unknown): SandboxFiscalSnapshot {
  const row = object(
    raw,
    [
      "schema",
      "purpose",
      "currency",
      "supplier",
      "lines",
      "net_minor",
      "tax_minor",
      "gross_minor",
    ],
    ["buyer"],
  );
  if (
    row.schema !== 1 ||
    row.purpose !== "sandbox_preparation_not_issued" ||
    row.currency !== "sar" ||
    !Array.isArray(row.lines) ||
    row.lines.length < 1 ||
    row.lines.length > 100
  )
    return failure();
  const lines: FiscalLine[] = row.lines
    .map((value) => {
      const line = object(value, ["id", "quantity", "net_minor", "tax_minor"]);
      const id = text(line.id, 110);
      if (
        !/^[A-Za-z0-9_-]+$/.test(id) ||
        !Number.isSafeInteger(line.quantity) ||
        Number(line.quantity) < 1 ||
        Number(line.quantity) > 1000000
      )
        return failure();
      fiscalMinor(line.net_minor);
      fiscalMinor(line.tax_minor);
      return {
        id,
        quantity: Number(line.quantity),
        net_minor: line.net_minor as string,
        tax_minor: line.tax_minor as string,
      };
    })
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  if (new Set(lines.map((line) => line.id)).size !== lines.length)
    return failure();
  const net = fiscalMinor(row.net_minor),
    tax = fiscalMinor(row.tax_minor),
    gross = fiscalMinor(row.gross_minor);
  if (
    net + tax !== gross ||
    gross === 0n ||
    lines.reduce((sum, line) => sum + fiscalMinor(line.net_minor), 0n) !==
      net ||
    lines.reduce((sum, line) => sum + fiscalMinor(line.tax_minor), 0n) !== tax
  )
    return failure();
  return {
    schema: 1,
    purpose: "sandbox_preparation_not_issued",
    currency: "sar",
    supplier: party(row.supplier, true),
    ...(row.buyer !== undefined ? { buyer: party(row.buyer) } : {}),
    lines,
    net_minor: row.net_minor as string,
    tax_minor: row.tax_minor as string,
    gross_minor: row.gross_minor as string,
  };
}
export function fiscalSnapshotDigest(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
/** Credits consume original paid line allocations, never current catalog/tax prices. */
export function assertSandboxCredit(
  original: SandboxFiscalSnapshot,
  previous: SandboxFiscalSnapshot[],
  requested: SandboxFiscalSnapshot,
): void {
  for (const note of [...previous, requested]) {
    if (
      note.currency !== original.currency ||
      JSON.stringify(note.supplier) !== JSON.stringify(original.supplier) ||
      JSON.stringify(note.buyer ?? null) !==
        JSON.stringify(original.buyer ?? null)
    )
      return failure();
  }
  const consumed = new Map<
    string,
    { quantity: number; net: bigint; tax: bigint }
  >();
  for (const note of [...previous, requested])
    for (const line of note.lines) {
      const amount = consumed.get(line.id) || { quantity: 0, net: 0n, tax: 0n };
      amount.quantity += line.quantity;
      amount.net += fiscalMinor(line.net_minor);
      amount.tax += fiscalMinor(line.tax_minor);
      consumed.set(line.id, amount);
    }
  for (const [id, amount] of consumed) {
    const line = original.lines.find((line) => line.id === id);
    if (
      !line ||
      amount.quantity > line.quantity ||
      amount.net > fiscalMinor(line.net_minor) ||
      amount.tax > fiscalMinor(line.tax_minor)
    )
      return failure();
  }
}
