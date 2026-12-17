import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  refundExecutionInstalled,
  reconcileOrderRefund,
} from "../lib/order-operations/refund";
/** Bounded read-only provider recovery. Never calls the monetary dispatcher. */
export default async function reconcileMerchantRefunds(scope: MedusaContainer) {
  if (process.env.MERCHANT_ORDER_REFUND_RECONCILIATION_ENABLED !== "true")
    return;
  refundExecutionInstalled();
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  const pending = await db("merchant_order_refund as r")
    .leftJoin("merchant_order_refund_effect as e", "e.id", "r.id")
    .whereNull("e.id")
    .select("r.id")
    .orderByRaw(
      "coalesce((select max(o.created_at) from merchant_order_refund_observation o where o.refund_id=r.id),r.created_at) asc",
    )
    .limit(20);
  for (const row of pending) {
    try {
      await reconcileOrderRefund(scope, row.id);
    } catch {
      /* Keep immutable pending journal. Retry only inspection/local accounting on next run. */
    }
  }
}
export const config = {
  name: "merchant-order-refunds-reconcile",
  schedule: "*/5 * * * *",
};
