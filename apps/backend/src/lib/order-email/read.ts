import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { orderEmailConfiguration } from "./configuration";
export async function readOrderEmails(scope: MedusaContainer) {
  const config = orderEmailConfiguration();
  if (!config) return { enabled: false, deliveries: [] };
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  const deliveries = await db("merchant_order_email")
    .select("order_id", "state", "created_at", "accepted_at")
    .orderBy("created_at", "desc")
    .orderBy("order_id")
    .limit(20);
  return { enabled: true, provider: config.provider, deliveries };
}
