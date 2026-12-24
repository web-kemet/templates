import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
export default async function cleanup(scope: MedusaContainer) {
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  // Delete expired codes even when onboarding is paused. No provider call or payment mutation.
  await db("moyasar_webhook_challenge")
    .whereIn(
      ["installation_id", "event_id"],
      db("moyasar_webhook_challenge")
        .select("installation_id", "event_id")
        .where("expires_at", "<", new Date(Date.now() - 3600000))
        .orderBy("expires_at")
        .limit(500),
    )
    .where("expires_at", "<", new Date(Date.now() - 3600000))
    .delete();
}
export const config = {
  name: "moyasar-onboarding-retention",
  schedule: "*/5 * * * *",
};
