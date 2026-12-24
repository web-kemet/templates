import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { verifyConventionalStaging } from "./verify-conventional-staging";
export const conventionalInstallMarkers = [
  "merchant_shipping_install",
  "merchant_order_review_install",
  "merchant_partial_refund_install",
  "merchant_regional_partial_refund_install",
  "merchant_return_restock_install",
];
export const paymentOffEmptyTables = [
  "order",
  "payment_collection",
  "payment_session",
  "payment",
  "capture",
  "refund",
  "gateway_checkout_owner",
  "gateway_order_admission",
  "gateway_attempt",
  "merchant_payment_session",
  "gateway_checkout",
  "payment_ownership",
  "iyzico_checkout_attempt",
  ...conventionalInstallMarkers,
];
/** Read-only structural eligibility, not proof of an external account or a restorable backup. */
export async function assessConventionalUpgrade(db: Knex | Knex.Transaction) {
  const markers: boolean[] = [];
  for (const table of conventionalInstallMarkers)
    markers.push(!!(await db(table).first()));
  if (markers.every(Boolean)) {
    await verifyConventionalStaging(db);
    return { state: "installed" as const, preserves_existing_data: true };
  }
  if (markers.some(Boolean))
    return {
      state: "blocked" as const,
      reason: "partial_installation_requires_review",
    };
  for (const table of paymentOffEmptyTables)
    if (await db(table).first())
      return {
        state: "blocked" as const,
        reason: "payment_or_order_history_requires_review",
      };
  const fn = await db.raw(
    "select to_regprocedure('gateway_oq_order(text)') is not null as installed",
  );
  if (fn.rows[0].installed)
    return {
      state: "blocked" as const,
      reason: "existing_guard_definitions_require_review",
    };
  return {
    state: "eligible_payment_off" as const,
    preserves_existing_data: true,
  };
}
