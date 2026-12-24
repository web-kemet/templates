import type { MedusaContainer } from "@medusajs/framework/types";
import { monitoringConfiguration } from "../lib/email-monitoring/policy";
import { monitoringDb } from "../lib/email-monitoring/service";
export default async function emailMonitoringRetention(scope: MedusaContainer) {
  if (!monitoringConfiguration()) return;
  const db = monitoringDb(scope);
  // Bound each tick. Suppressions never expire automatically.
  await db("email_delivery_event")
    .whereIn(
      "id",
      db("email_delivery_event")
        .select("id")
        .where("received_at", "<", new Date(Date.now() - 90 * 86400000))
        .orderBy("received_at")
        .limit(1000),
    )
    .delete();
}
export const config = {
  name: "email-monitoring-retention",
  schedule: "*/10 * * * *",
};
