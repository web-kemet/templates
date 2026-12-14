import { model } from "@medusajs/framework/utils";
/** Singleton occupied slot is DB-unique even if Redis ownership is lost. */
export const GatewayWriteBarrier = model.define("gateway_write_barrier", {
  id: model.id({ prefix: "gwb" }).primaryKey(),
  slot: model.text().unique().nullable(),
  state: model.enum(["active", "finished", "uncertain"]).default("active"),
});
