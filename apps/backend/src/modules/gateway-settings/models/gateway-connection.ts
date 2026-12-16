import { model } from "@medusajs/framework/utils";
export const GatewayConnection = model.define("gateway_connection", {
  id: model.id().primaryKey(),
  revision: model.number().default(0),
  state: model
    .enum(["disabled", "configured", "ready", "enabled", "draining"])
    .default("disabled"),
  credential_version_id: model.text().nullable(),
  stepup_window: model.dateTime().nullable(),
  stepup_last_at: model.dateTime().nullable(),
  stepup_attempts: model.number().default(0),
});
