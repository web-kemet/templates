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
  if (!config) return { enabled: false, deliveries: [] };
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  const deliveries = await db("merchant_order_email")
    .select("order_id", "kind", "state", "created_at", "accepted_at")
    .orderBy("created_at", "desc")
    .orderBy("order_id")
    .limit(20);
  const shipmentConfig = shipmentEmailConfiguration();
  if (shipmentConfig) {
    const shipments = await db("merchant_shipment_email")
      .select("order_id", "kind", "state", "created_at", "accepted_at")
      .orderBy("created_at", "desc")
      .orderBy("order_id")
      .limit(20);
    deliveries.push(...shipments);
    deliveries.sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime() ||
        a.order_id.localeCompare(b.order_id) ||
        a.kind.localeCompare(b.kind),
    );
  }
  const nativeConfig = nativeEmailConfiguration();
  if (nativeConfig) {
    deliveries.push(
      ...(await db("merchant_native_order_email")
        .select("order_id", "kind", "state", "created_at", "accepted_at")
        .orderBy("created_at", "desc")
        .limit(20)),
    );
    deliveries.sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime() ||
        a.order_id.localeCompare(b.order_id) ||
        a.kind.localeCompare(b.kind),
    );
  }
  const refundConfig = refundEmailConfiguration();
  if (refundConfig) {
    deliveries.push(
      ...(await db("merchant_refund_email")
        .select("order_id", "kind", "state", "created_at", "accepted_at")
        .orderBy("created_at", "desc")
        .limit(20)),
    );
    deliveries.sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime() ||
        a.order_id.localeCompare(b.order_id) ||
        a.kind.localeCompare(b.kind),
    );
  }
  return {
    native_enabled: !!nativeConfig,
    refund_enabled: !!refundConfig,
    enabled: true,
    provider: config.provider,
    shipment_enabled: !!shipmentConfig,
    deliveries: deliveries.slice(0, 20),
  };
}
