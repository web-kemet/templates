import { model } from "@medusajs/framework/utils"

// Persistence scaffold only. No signing, authority submission or compliance claim.
export const Invoice = model.define("zatca_invoice", {
  id: model.id().primaryKey(),
  order_id: model.text().index(),
  document_kind: model.enum(["invoice", "credit_note", "debit_note"]),
  status: model.enum(["draft", "pending", "accepted", "rejected"]).default("draft"),
  environment: model.enum(["sandbox", "production"]).default("sandbox"),
  snapshot: model.json(),
  authority_reference: model.text().nullable(),
})
