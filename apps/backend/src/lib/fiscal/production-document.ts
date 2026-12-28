import { signWithProductionSdk } from "./production-sdk";
import type { KeyObject } from "node:crypto";
import {
  saudiUnsignedDocument,
  saudiFiscalParty,
  type SaudiFiscalParty,
} from "./saudi-unsigned-document";
import { saudiInvoiceHash } from "./saudi-xml-signature";
import type { SaudiConnectedDocument } from "./native-order-documents";
export const INITIAL_SAUDI_PREVIOUS_HASH = Buffer.from(
  "5feceb66ffc86f38d952786c6d696c79c2dbc239dd4e91b46729d73a27fb57e9",
).toString("base64");
export function productionDocument(
  source: SaudiConnectedDocument,
  allocation: {
    number: string;
    uuid: string;
    counter: string;
    previous_hash: string;
    issued_at: string;
    seller: SaudiFiscalParty;
    invoice_type: "standard" | "simplified";
    buyer?: SaudiFiscalParty;
    original?: { document: ReturnType<typeof saudiUnsignedDocument> };
  },
) {
  if (
    source.purpose !== "native_order_document_source_not_issued" ||
    source.currency !== "sar"
  )
    throw Error("Connected Saudi source required");
  const a = allocation;
  if (source.kind === "credit_note" && !a.original)
    throw Error("Original issued invoice required");
  if (source.kind === "invoice" && a.original)
    throw Error("Unexpected original invoice");
  const original = a.original?.document;
  if (
    original &&
    (original.seller.vat_number !== a.seller.vat_number ||
      original.invoice_type !== a.invoice_type ||
      JSON.stringify(
        original.buyer ? saudiFiscalParty(original.buyer) : null,
      ) !== JSON.stringify(a.buyer ? saudiFiscalParty(a.buyer) : null))
  )
    throw Error("Credit must preserve original parties and invoice type");
  // Preserve booked amounts, never silently change a paid order to fit fiscal validation.
  // BaseQuantity quotes the exact net price per original purchased quantity (no rounded unit prices).
  return saudiUnsignedDocument({
    id: a.number,
    uuid: a.uuid,
    kind: source.kind,
    invoice_type: a.invoice_type,
    issued_at: a.issued_at,
    delivery_date: source.occurred_at.slice(0, 10),
    invoice_counter: a.counter,
    previous_invoice_hash: a.previous_hash,
    seller: saudiFiscalParty(a.seller),
    ...(a.buyer ? { buyer: saudiFiscalParty(a.buyer) } : {}),
    ...(original
      ? {
          original_invoice_id: original.id,
          reason: "Refund of original payment",
          original_tax_allocation: "credit_prefix_v1",
        }
      : {}),
    // The native pin identifies the gateway, not its underlying card/wallet instrument.
    // UNTDID 4461 code 1 avoids falsely declaring every captured wallet payment a card.
    payment_means: "1",
    lines: source.components.map((c, index) => ({
      id: String(index + 1),
      description: c.description,
      quantity: c.quantity,
      price_base_quantity: c.quantity,
      unit_net_minor: c.net_minor,
      net_minor: c.net_minor,
      tax_minor: c.tax_minor,
    })),
    net_minor: source.net_minor,
    tax_minor: source.tax_minor,
    gross_minor: source.gross_minor,
    prepaid_minor: source.kind === "invoice" ? source.gross_minor : "0",
  });
}
/** Production uses the vendor SDK profile, never the simulation XMLDSig kernel. */
export async function signProductionDocument(
  document: ReturnType<typeof saudiUnsignedDocument>,
  key: KeyObject,
  token: string,
  env: NodeJS.ProcessEnv = process.env,
) {
  return signWithProductionSdk(document, key, token, env);
}
/** Returned cleared documents may change ONLY excluded signature/QR fields. */
export async function validateClearedInvoice(
  base64: unknown,
  invoice: { invoice_hash: string; uuid: string; document: { id: string } },
) {
  if (
    typeof base64 !== "string" ||
    base64.length > Math.ceil(1048576 / 3) * 4 ||
    Buffer.from(base64, "base64").toString("base64") !== base64
  )
    throw Error("Invalid cleared invoice");
  const xml = Buffer.from(base64, "base64").toString("utf8");
  if ((await saudiInvoiceHash(xml)) !== invoice.invoice_hash)
    throw Error("Cleared invoice differs from issued accounting");
  const { XmlDocument, ParseOption } = await import("libxml2-wasm");
  const doc = XmlDocument.fromString(xml, {
    option: ParseOption.XML_PARSE_NO_XXE | ParseOption.XML_PARSE_NONET,
  });
  try {
    const ns = {
      i: "urn:oasis:names:specification:ubl:schema:xsd:Invoice-2",
      cbc: "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2",
    };
    const uuid = doc.find("/i:Invoice/cbc:UUID", ns),
      ids = doc.find("/i:Invoice/cbc:ID", ns);
    if (
      uuid.length !== 1 ||
      ids.length !== 1 ||
      uuid[0].content !== invoice.uuid ||
      ids[0].content !== invoice.document.id
    )
      throw Error("Cleared invoice identity mismatch");
  } finally {
    doc.dispose();
  }
  return xml;
}
