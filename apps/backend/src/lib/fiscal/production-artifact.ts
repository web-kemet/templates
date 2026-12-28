import QRCode from "qrcode";
import { saudiMinorDecimal } from "./saudi-unsigned-document";
const e = (v: unknown) =>
  String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
/** Human-readable copy of the immutable issued XML. Not a replacement for the XML legal artifact. */
export async function productionInvoiceHtml(
  xml: string,
  document: Record<string, any>,
) {
  const { XmlDocument, ParseOption } = await import("libxml2-wasm");
  const parsed = XmlDocument.fromString(xml, {
    option: ParseOption.XML_PARSE_NO_XXE | ParseOption.XML_PARSE_NONET,
  });
  let qr = "";
  try {
    const nodes = parsed.find(
      "//cac:AdditionalDocumentReference[cbc:ID='QR']/cac:Attachment/cbc:EmbeddedDocumentBinaryObject",
      {
        cac: "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2",
        cbc: "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2",
      },
    );
    if (nodes.length !== 1 || !nodes[0].content)
      throw Error("Issued QR unavailable");
    qr = nodes[0].content;
  } finally {
    parsed.dispose();
  }
  const image = await QRCode.toDataURL(qr, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 240,
  });
  const party = (p: Record<string, any>) =>
    `<p><strong>${e(p.name)}</strong><br>VAT / الرقم الضريبي: ${e(p.vat_number)}<br>CRN / السجل التجاري: ${e(p.commercial_registration)}<br>${e(p.address.building)} ${e(p.address.street)}, ${e(p.address.district)}, ${e(p.address.city)} ${e(p.address.postal_code)}, SA</p>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${e(document.id)}</title><style>body{font:16px system-ui;max-width:960px;margin:2rem auto;padding:1rem;color:#111}table{width:100%;border-collapse:collapse}th,td{padding:.6rem;border:1px solid #bbb;text-align:start}img{width:240px;height:240px}p{line-height:1.7}@media print{body{margin:0}tr,img{break-inside:avoid}}</style></head><body><h1>${document.kind === "credit_note" ? "Credit note / إشعار دائن" : document.invoice_type === "simplified" ? "Simplified tax invoice / فاتورة ضريبية مبسطة" : "Tax invoice / فاتورة ضريبية"}</h1><p>${e(document.id)} · ${e(document.issued_at)} UTC</p><h2>Seller / البائع</h2>${party(document.seller)}${document.buyer ? `<h2>Buyer / المشتري</h2>${party(document.buyer)}` : ""}${document.original_invoice_id ? `<p>Original invoice / الفاتورة الأصلية: ${e(document.original_invoice_id)}<br>${e(document.reason)}</p>` : ""}<table><thead><tr><th>Item / المنتج</th><th>Quantity / الكمية</th><th>Net SAR / الصافي</th><th>VAT SAR / الضريبة</th><th>Total SAR / الإجمالي</th></tr></thead><tbody>${document.lines.map((l: Record<string, any>) => `<tr><td>${e(l.description)}</td><td>${e(l.quantity)}</td><td>${saudiMinorDecimal(l.net_minor)}</td><td>${saudiMinorDecimal(l.tax_minor)}</td><td>${saudiMinorDecimal((BigInt(l.net_minor) + BigInt(l.tax_minor)).toString())}</td></tr>`).join("")}</tbody></table><p>VAT rate / نسبة الضريبة: 15%<br>Net / الصافي: ${saudiMinorDecimal(document.net_minor)} SAR<br>VAT / الضريبة: ${saudiMinorDecimal(document.tax_minor)} SAR<br><strong>Total / الإجمالي: ${saudiMinorDecimal(document.gross_minor)} SAR</strong></p><img alt="Invoice QR / رمز الفاتورة" src="${image}"><p>Human-readable copy. Keep the accompanying signed XML. / نسخة مقروءة. احتفظ بملف XML الموقّع المرفق.</p></body></html>`;
}
