import { productionInvoiceHtml } from "../../../../../lib/fiscal/production-artifact";
import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { connectionOwner } from "../../../../../lib/payment-connection/access";
import { productionInvoiceDownload } from "../../../../../lib/fiscal/production-issuer";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
  try {
    await connectionOwner(req, "fiscal");
    if (
      Object.keys(req.query).some((k) => k !== "format") ||
      !["xml", "html"].includes(String(req.query.format ?? "xml"))
    )
      throw Error();
    const file = await productionInvoiceDownload(req.scope, req.params.id);
    if (req.query.format === "html") {
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'none'; img-src data:; style-src 'unsafe-inline'; sandbox",
      );
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${file.number}.html"`,
      );
      return res.send(await productionInvoiceHtml(file.xml, file.document));
    }
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${file.number}.xml"`,
    );
    return res.send(Buffer.from(file.xml));
  } catch {
    return res.status(404).json({ code: "issued_invoice_unavailable" });
  }
}
