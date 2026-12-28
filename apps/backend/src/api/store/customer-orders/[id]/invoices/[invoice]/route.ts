import { productionInvoiceHtml } from "../../../../../../lib/fiscal/production-artifact";
import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  productionInvoiceDownload,
  productionArchiveInstallation,
} from "../../../../../../lib/fiscal/production-issuer";
import { orderOwner } from "../../../../../../lib/customer-orders";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
  if (req.auth_context?.actor_type !== "customer")
    return res.status(401).json({ code: "sign_in_required" });
  try {
    orderOwner(req.auth_context.actor_id, req.params.id);
    const installation = productionArchiveInstallation();
    if (
      !installation ||
      Object.keys(req.query).some((k) => k !== "format") ||
      !["xml", "html"].includes(String(req.query.format ?? "xml")) ||
      !/^spi_[a-f0-9]{64}$/.test(req.params.invoice)
    )
      throw Error();
    const db = req.scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
    const owned = await db("saudi_production_invoice as i")
      .join("saudi_order_document as s", "s.id", "i.source_id")
      .join("order as o", "o.id", "s.order_id")
      .where({
        "i.id": req.params.invoice,
        "i.installation_id": installation,
        "o.id": req.params.id,
        "o.customer_id": req.auth_context.actor_id,
        "o.is_draft_order": false,
      })
      .whereNull("o.deleted_at")
      .first("i.id");
    if (!owned) throw Error();
    const file = await productionInvoiceDownload(req.scope, owned.id);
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
