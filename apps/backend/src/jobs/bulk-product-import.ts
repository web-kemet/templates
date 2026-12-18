import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { processImport } from "../lib/bulk-import/service";
export default async function bulkProductImport(scope: MedusaContainer) {
  try {
    const db = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    await db("merchant_import_job")
      .whereIn("state", ["preview", "invalid"])
      .where("expires_at", "<", db.raw("clock_timestamp()"))
      .update({ state: "expired" });
    await db("merchant_import_job")
      .where({ state: "expired" })
      .whereRaw("jsonb_array_length(payload->'rows')>0")
      .where("created_at", "<", db.raw("clock_timestamp()-interval '30 days'"))
      .update({ payload: { rows: [], products: [] }, setup: {} });
    for (let i = 0; i < 5; i++) {
      const r = await processImport(scope);
      if (r.state === "idle") break;
    }
  } catch {
    throw Error("Bulk product import processing unavailable");
  }
}
export const config = { name: "bulk-product-import", schedule: "* * * * *" };
