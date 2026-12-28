import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { orderOwner } from "../../../../../lib/customer-orders";
import { productionArchiveInstallation } from "../../../../../lib/fiscal/production-issuer";
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  if (req.auth_context?.actor_type !== "customer")
    return res.status(401).json({ code: "sign_in_required" });
  try {
    orderOwner(req.auth_context.actor_id, req.params.id);
    if (Object.keys(req.query).length) throw Error();
    const db = req.scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
    if (
      !(await db("order")
        .where({
          id: req.params.id,
          customer_id: req.auth_context.actor_id,
          is_draft_order: false,
        })
        .whereNull("deleted_at")
        .first("id"))
    )
      throw Error();
    const installation = productionArchiveInstallation();
    if (!installation) return res.json({ invoices: [] });
    const rows = await db("saudi_production_invoice as i")
      .join("saudi_order_document as s", "s.id", "i.source_id")
      .where({
        "i.installation_id": installation,
        "s.order_id": req.params.id,
      })
      .where(function () {
        this.whereRaw("i.document->>'invoice_type'='simplified'").orWhereExists(
          db("saudi_production_attempt as a")
            .join("saudi_production_receipt as r", "r.attempt_id", "a.id")
            .select(db.raw("1"))
            .whereRaw("a.invoice_id=i.id")
            .where("r.outcome", "cleared"),
        );
      })
      .select("i.id", "i.number", db.raw("i.document->>'kind' as kind"))
      .orderBy("i.counter")
      .limit(100);
    return res.json({ invoices: rows });
  } catch {
    return res.status(404).json({ code: "issued_invoices_unavailable" });
  }
}
