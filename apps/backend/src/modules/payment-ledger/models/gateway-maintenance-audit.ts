import { model } from "@medusajs/framework/utils";
/** Append-only operational audit; no addresses, secrets, provider payloads or row clearing. */
export const GatewayMaintenanceAudit = model.define(
  "gateway_maintenance_audit",
  {
    id: model.id({ prefix: "gma" }).primaryKey(),
    operation: model.enum([
      "recovery_assessment",
      "retention_plan",
      "retention_apply",
      "recorded_barrier_release",
    ]),
    actor_id: model.text(),
    incident_reference: model.text(),
    subject_hash: model.text(),
    revision_hash: model.text(),
    affected_count: model.number().default(0),
  },
);
