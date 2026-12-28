/** Narrow unsigned UBL preparation. NOT signed, authority-ready or legal invoice issuance. */
import { fiscalMinor } from "./sandbox-snapshot";
type Address = {
  street: string;
  building: string;
  district: string;
  city: string;
  postal_code: string;
  country: "SA";
  additional_number?: string;
};
export type SaudiFiscalParty = {
  name: string;
  vat_number: string;
  commercial_registration: string;
  address: Address;
};
type Party = SaudiFiscalParty;
type Line = {
  id: string;
  description: string;
  quantity: number;
  unit_net_minor: string;
  price_base_quantity?: number;
  net_minor: string;
  tax_minor: string;
};
type Document = {
  id: string;
  uuid: string;
  kind: "invoice" | "credit_note";
  invoice_type: "standard" | "simplified";
  issued_at: string;
  delivery_date: string;
  invoice_counter: string;
  previous_invoice_hash: string;
  seller: Party;
  buyer?: Party;
  original_invoice_id?: string;
  reason?: string;
  payment_means: "1" | "10" | "30" | "48";
  lines: Line[];
  net_minor: string;
  tax_minor: string;
  gross_minor: string;
  prepaid_minor: string;
  original_tax_allocation?: "credit_prefix_v1";
};
function invalid(): never {
  throw Error("Unsupported or invalid Saudi unsigned preparation document");
}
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
    return invalid();
  const row = value as Record<string, unknown>;
  if (
    required.some((key) => !Object.prototype.hasOwnProperty.call(row, key)) ||
    Object.keys(row).some((key) => ![...required, ...optional].includes(key))
  )
    return invalid();
  return row;
}
function text(value: unknown, max: number): string {
  if (
    typeof value !== "string" ||
    !value ||
    value !== value.trim() ||
    value.length > max ||
    /[\x00-\x1f\x7f\uFFFE\uFFFF\uD800-\uDFFF]/u.test(value)
  )
    return invalid();
  return value;
}
function pattern(value: unknown, regex: RegExp, max = 100) {
  const s = text(value, max);
  if (!regex.test(s)) return invalid();
  return s;
}
function date(value: unknown) {
  const s = pattern(value, /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/, 10);
  const parsed = new Date(s + "T00:00:00Z");
  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== s
  )
    return invalid();
  return s;
}
export function saudiFiscalParty(raw: unknown): Party {
  const p = object(raw, [
    "name",
    "vat_number",
    "commercial_registration",
    "address",
  ]);
  const a = object(
    p.address,
    ["street", "building", "district", "city", "postal_code", "country"],
    ["additional_number"],
  );
  if (a.country !== "SA") return invalid();
  const name = text(p.name, 200);
  if (Buffer.byteLength(name, "utf8") > 255) return invalid();
  return {
    name,
    vat_number: pattern(p.vat_number, /^3[0-9]{13}3$/, 15),
    commercial_registration: pattern(
      p.commercial_registration,
      /^[0-9]{10}$/,
      10,
    ),
    address: {
      street: text(a.street, 200),
      building: pattern(a.building, /^[0-9]{4}$/, 4),
      district: text(a.district, 100),
      city: text(a.city, 100),
      postal_code: pattern(a.postal_code, /^[0-9]{5}$/, 5),
      country: "SA",
      ...(a.additional_number !== undefined
        ? { additional_number: pattern(a.additional_number, /^[0-9]{4}$/, 4) }
        : {}),
    },
  };
}
const tax = (net: bigint) => (net * 15n + 50n) / 100n;
export function saudiUnsignedDocument(raw: unknown): Document {
  const d = object(
    raw,
    [
      "id",
      "uuid",
      "kind",
      "invoice_type",
      "issued_at",
      "delivery_date",
      "invoice_counter",
      "previous_invoice_hash",
      "seller",
      "payment_means",
      "lines",
      "net_minor",
      "tax_minor",
      "gross_minor",
      "prepaid_minor",
    ],
    ["buyer", "original_invoice_id", "reason", "original_tax_allocation"],
  );
  if (
    typeof d.kind !== "string" ||
    typeof d.invoice_type !== "string" ||
    !["invoice", "credit_note"].includes(d.kind) ||
    !["standard", "simplified"].includes(d.invoice_type) ||
    !["1", "10", "30", "48"].includes(String(d.payment_means)) ||
    typeof d.payment_means !== "string"
  )
    return invalid();
  const issued = pattern(
    d.issued_at,
    /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$/,
    20,
  );
  if (
    !Number.isFinite(Date.parse(issued)) ||
    new Date(issued).toISOString() !== issued.replace("Z", ".000Z")
  )
    return invalid();
  const delivery = date(d.delivery_date);
  const previous = text(d.previous_invoice_hash, 88);
  const initial = Buffer.from(
    "5feceb66ffc86f38d952786c6d696c79c2dbc239dd4e91b46729d73a27fb57e9",
  ).toString("base64");
  if (
    !(d.invoice_counter === "1" && previous === initial) &&
    (!/^[A-Za-z0-9+/]{43}=$/.test(previous) ||
      Buffer.from(previous, "base64").length !== 32 ||
      Buffer.from(previous, "base64").toString("base64") !== previous)
  )
    return invalid();
  if (!Array.isArray(d.lines) || d.lines.length < 1 || d.lines.length > 100)
    return invalid();
  if (
    d.original_tax_allocation !== undefined &&
    (d.kind !== "credit_note" ||
      d.original_tax_allocation !== "credit_prefix_v1")
  )
    return invalid();
  const taxMatches = (net: bigint, paid: bigint) => {
    const delta = tax(net) - paid;
    return (
      delta === 0n ||
      (d.original_tax_allocation === "credit_prefix_v1" &&
        delta >= -1n &&
        delta <= 1n)
    );
  };
  const lines: Line[] = d.lines.map((rawLine) => {
    const line = object(
      rawLine,
      [
        "id",
        "description",
        "quantity",
        "unit_net_minor",
        "net_minor",
        "tax_minor",
      ],
      ["price_base_quantity"],
    );
    if (
      !Number.isSafeInteger(line.quantity) ||
      Number(line.quantity) < 1 ||
      Number(line.quantity) > 1000000
    )
      return invalid();
    const net = fiscalMinor(line.net_minor),
      unit = fiscalMinor(line.unit_net_minor),
      paidTax = fiscalMinor(line.tax_minor);
    const base =
      line.price_base_quantity === undefined ? 1 : line.price_base_quantity;
    if (
      !Number.isSafeInteger(base) ||
      Number(base) < 1 ||
      Number(base) > 1000000
    )
      return invalid();
    if (
      unit * BigInt(Number(line.quantity)) !== net * BigInt(Number(base)) ||
      !taxMatches(net, paidTax)
    )
      return invalid();
    return {
      id: pattern(line.id, /^[A-Za-z0-9_-]+$/, 100),
      description: text(line.description, 500),
      quantity: Number(line.quantity),
      unit_net_minor: line.unit_net_minor as string,
      ...(line.price_base_quantity === undefined
        ? {}
        : { price_base_quantity: Number(base) }),
      net_minor: line.net_minor as string,
      tax_minor: line.tax_minor as string,
    };
  });
  if (new Set(lines.map((line) => line.id)).size !== lines.length)
    return invalid();
  const net = fiscalMinor(d.net_minor),
    paidTax = fiscalMinor(d.tax_minor),
    gross = fiscalMinor(d.gross_minor),
    prepaid = fiscalMinor(d.prepaid_minor);
  if (
    net + paidTax !== gross ||
    gross === 0n ||
    prepaid > gross ||
    lines.reduce((sum, line) => sum + fiscalMinor(line.net_minor), 0n) !==
      net ||
    lines.reduce((sum, line) => sum + fiscalMinor(line.tax_minor), 0n) !==
      paidTax ||
    !taxMatches(net, paidTax)
  )
    return invalid();
  const buyer = d.buyer === undefined ? undefined : saudiFiscalParty(d.buyer);
  if (d.invoice_type === "standard" && !buyer) return invalid();
  if (
    d.kind === "invoice" &&
    (d.original_invoice_id !== undefined || d.reason !== undefined)
  )
    return invalid();
  const original =
    d.kind === "credit_note" ? text(d.original_invoice_id, 100) : undefined;
  const reason = d.kind === "credit_note" ? text(d.reason, 500) : undefined;
  if (original === d.id) return invalid();
  return {
    id: text(d.id, 100),
    uuid: pattern(
      d.uuid,
      /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i,
      36,
    ).toLowerCase(),
    kind: d.kind as Document["kind"],
    invoice_type: d.invoice_type as Document["invoice_type"],
    issued_at: issued,
    delivery_date: delivery,
    invoice_counter: pattern(d.invoice_counter, /^[1-9][0-9]{0,14}$/, 15),
    previous_invoice_hash: previous,
    seller: saudiFiscalParty(d.seller),
    ...(buyer ? { buyer } : {}),
    ...(original ? { original_invoice_id: original, reason } : {}),
    payment_means: d.payment_means as Document["payment_means"],
    lines,
    net_minor: d.net_minor as string,
    tax_minor: d.tax_minor as string,
    gross_minor: d.gross_minor as string,
    prepaid_minor: d.prepaid_minor as string,
    ...(d.original_tax_allocation
      ? { original_tax_allocation: "credit_prefix_v1" as const }
      : {}),
  };
}
function escape(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
function element(name: string, value: string) {
  return `<cbc:${name}>${escape(value)}</cbc:${name}>`;
}
export function saudiMinorDecimal(value: string) {
  const n = fiscalMinor(value);
  return (n / 100n).toString() + "." + (n % 100n).toString().padStart(2, "0");
}
const money = (name: string, value: string) =>
  `<cbc:${name} currencyID="SAR">${saudiMinorDecimal(value)}</cbc:${name}>`;
function address(p: Party) {
  const a = p.address;
  return `<cac:PostalAddress>${element("StreetName", a.street)}${element("BuildingNumber", a.building)}${a.additional_number ? element("PlotIdentification", a.additional_number) : ""}${element("CitySubdivisionName", a.district)}${element("CityName", a.city)}${element("PostalZone", a.postal_code)}<cac:Country>${element("IdentificationCode", "SA")}</cac:Country></cac:PostalAddress>`;
}
function partyXml(name: string, p?: Party) {
  if (!p) return `<cac:${name}/>`;
  return `<cac:${name}><cac:Party><cac:PartyIdentification><cbc:ID schemeID="CRN">${p.commercial_registration}</cbc:ID></cac:PartyIdentification>${address(p)}<cac:PartyTaxScheme>${element("CompanyID", p.vat_number)}<cac:TaxScheme>${element("ID", "VAT")}</cac:TaxScheme></cac:PartyTaxScheme><cac:PartyLegalEntity>${element("RegistrationName", p.name)}</cac:PartyLegalEntity></cac:Party></cac:${name}>`;
}
const category = (name: string) =>
  `<cac:${name}>${element("ID", "S")}${element("Percent", "15.00")}<cac:TaxScheme>${element("ID", "VAT")}</cac:TaxScheme></cac:${name}>`;
/** Five basic UTF-8 TLV fields only. NOT Phase-2 signed QR, and not a QR image. */
function basicQr(d: Document) {
  const values = [
    d.seller.name,
    d.seller.vat_number,
    d.issued_at,
    saudiMinorDecimal(d.gross_minor),
    saudiMinorDecimal(d.tax_minor),
  ];
  return Buffer.concat(
    values.map((value, index) => {
      const bytes = Buffer.from(value, "utf8");
      if (bytes.length > 255) return invalid();
      return Buffer.concat([Buffer.from([index + 1, bytes.length]), bytes]);
    }),
  ).toString("base64");
}
export function buildSaudiUnsignedPreparation(raw: unknown) {
  const d = saudiUnsignedDocument(raw);
  const xml = `<?xml version="1.0" encoding="UTF-8"?><Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">${element("ProfileID", "reporting:1.0")}${element("ID", d.id)}${element("UUID", d.uuid)}${element("IssueDate", d.issued_at.slice(0, 10))}${element("IssueTime", d.issued_at.slice(11))}<cbc:InvoiceTypeCode name="${d.invoice_type === "standard" ? "0100000" : "0200000"}">${d.kind === "invoice" ? "388" : "381"}</cbc:InvoiceTypeCode>${element("DocumentCurrencyCode", "SAR")}${element("TaxCurrencyCode", "SAR")}${d.original_invoice_id ? `<cac:BillingReference><cac:InvoiceDocumentReference>${element("ID", d.original_invoice_id)}</cac:InvoiceDocumentReference></cac:BillingReference>` : ""}<cac:AdditionalDocumentReference>${element("ID", "ICV")}${element("UUID", d.invoice_counter)}</cac:AdditionalDocumentReference><cac:AdditionalDocumentReference>${element("ID", "PIH")}<cac:Attachment><cbc:EmbeddedDocumentBinaryObject mimeCode="text/plain">${d.previous_invoice_hash}</cbc:EmbeddedDocumentBinaryObject></cac:Attachment></cac:AdditionalDocumentReference>${partyXml("AccountingSupplierParty", d.seller)}${partyXml("AccountingCustomerParty", d.buyer)}<cac:Delivery>${element("ActualDeliveryDate", d.delivery_date)}</cac:Delivery><cac:PaymentMeans>${element("PaymentMeansCode", d.payment_means)}${d.reason ? element("InstructionNote", d.reason) : ""}</cac:PaymentMeans><cac:TaxTotal>${money("TaxAmount", d.tax_minor)}</cac:TaxTotal><cac:TaxTotal>${money("TaxAmount", d.tax_minor)}<cac:TaxSubtotal>${money("TaxableAmount", d.net_minor)}${money("TaxAmount", d.tax_minor)}${category("TaxCategory")}</cac:TaxSubtotal></cac:TaxTotal><cac:LegalMonetaryTotal>${money("LineExtensionAmount", d.net_minor)}${money("TaxExclusiveAmount", d.net_minor)}${money("TaxInclusiveAmount", d.gross_minor)}${money("AllowanceTotalAmount", "0")}${money("PrepaidAmount", d.prepaid_minor)}${money("PayableAmount", (fiscalMinor(d.gross_minor) - fiscalMinor(d.prepaid_minor)).toString())}</cac:LegalMonetaryTotal>${d.lines.map((line) => `<cac:InvoiceLine>${element("ID", line.id)}<cbc:InvoicedQuantity unitCode="PCE">${line.quantity}</cbc:InvoicedQuantity>${money("LineExtensionAmount", line.net_minor)}<cac:TaxTotal>${money("TaxAmount", line.tax_minor)}${money("RoundingAmount", (fiscalMinor(line.net_minor) + fiscalMinor(line.tax_minor)).toString())}</cac:TaxTotal><cac:Item>${element("Name", line.description)}${category("ClassifiedTaxCategory")}</cac:Item><cac:Price>${money("PriceAmount", line.unit_net_minor)}${line.price_base_quantity ? `<cbc:BaseQuantity unitCode="PCE">${line.price_base_quantity}</cbc:BaseQuantity>` : ""}</cac:Price></cac:InvoiceLine>`).join("")}</Invoice>`;
  return {
    purpose: "unsigned_saudi_preparation" as const,
    submission_ready: false as const,
    xml,
    basic_qr_payload: basicQr(d),
    qr_phase: "basic_five_fields_not_phase2" as const,
  };
}
