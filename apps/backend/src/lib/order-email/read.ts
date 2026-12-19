import { lifecycleEmailConfiguration } from "../customer-lifecycle-email";
import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  nativeEmailConfiguration,
  refundEmailConfiguration,
  shipmentEmailConfiguration,
  orderEmailConfiguration,
} from "./configuration";
export async function readOrderEmails(scope: MedusaContainer) {
  const config = orderEmailConfiguration();
  if (!config) {
    const lifecycle = lifecycleEmailConfiguration();
    if (!lifecycle) return { enabled: false, deliveries: [] };
    const deliveries = await scope
      .resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION)(
        "customer_lifecycle_notice",
      )
      .select("order_id", "kind", "state", "created_at", "accepted_at")
      .orderBy("created_at", "desc")
      .limit(20);
    return {
      enabled: true,
      provider: lifecycle.provider,
      lifecycle_enabled: true,
      deliveries,
    };
  }
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  const shipmentConfig = shipmentEmailConfiguration();
  const nativeConfig = nativeEmailConfiguration();
  const refundConfig = refundEmailConfiguration();
  const tables = ["merchant_order_email"];
  if (shipmentConfig) tables.push("merchant_shipment_email");
  if (nativeConfig) tables.push("merchant_native_order_email");
  if (refundConfig) tables.push("merchant_refund_email");
  const batches = await Promise.all(
    tables.map((table) =>
      db(table)
        .select("order_id", "kind", "state", "created_at", "accepted_at")
        .orderBy("created_at", "desc")
        .orderBy("order_id")
        .limit(20),
    ),
  );
  if (lifecycleEmailConfiguration())
    batches.push(
      await db("customer_lifecycle_notice")
        .select("order_id", "kind", "state", "created_at", "accepted_at")
        .orderBy("created_at", "desc")
        .limit(20),
    );
  const deliveries = batches
    .flat()
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime() ||
        a.order_id.localeCompare(b.order_id) ||
        a.kind.localeCompare(b.kind),
    );
  return {
    lifecycle_enabled: !!lifecycleEmailConfiguration(),
    native_enabled: !!nativeConfig,
    refund_enabled: !!refundConfig,
    enabled: true,
    provider: config.provider,
    shipment_enabled: !!shipmentConfig,
    deliveries: deliveries.slice(0, 20),
  };
}
