import { model } from "@medusajs/framework/utils";
export const GatewayConnectionAudit = model.define("gateway_connection_audit", {
  id: model.id({ prefix: "gca" }).primaryKey(),
  actor_id: model.text(),
  operation: model.enum(["draft_saved", "draft_disabled"]),
  revision: model.number(),
  credential_version_id: model.text(),
});
