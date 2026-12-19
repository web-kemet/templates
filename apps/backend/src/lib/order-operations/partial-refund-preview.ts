import { moyasarSequentialRefundsInstalled } from "./moyasar-sequential-refund-install";
import { createHash } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { orderOperationsInstalled } from "./policy";
/** Read-only, deliberately no provider call/admission/financial side effects. */
export async function previewPartialRefund(
  scope: MedusaContainer,
  orderId: string,
  inspectionId: string,
  refundShipping = false,
) {
  if (
    !orderOperationsInstalled() ||
    process.env.MERCHANT_PARTIAL_REFUND_PREVIEW_ENABLED !== "true" ||
    !/^order_[A-Za-z0-9]+$/.test(orderId) ||
    !/^mret_[a-f0-9]{64}$/.test(inspectionId)
  )
    throw Error("Partial refund preview unavailable");
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  return db.transaction(async (trx) => {
    await trx.raw(
      "set transaction isolation level repeatable read,read only;set local statement_timeout='3000ms'",
    );
    return projectPartialRefundPreview(
      trx,
      orderId,
      inspectionId,
      refundShipping,
    );
  });
}
/** Shared native projection; caller owns snapshot/transaction isolation. No writes. */
export async function projectPartialRefundPreview(
  trx: Knex.Transaction,
  orderId: string,
  inspectionId: string,
  refundShipping = false,
) {
  const inspection = await trx("merchant_return_event")
    .where({ id: inspectionId, order_id: orderId, action: "inspect" })
    .first();
  const enrollment = await trx("merchant_conventional_shipping")
    .where({ order_id: orderId })
    .first();
  if (
    !inspection ||
    !enrollment ||
    (await trx("merchant_order_refund").where({ order_id: orderId }).first())
  )
    throw Error("Supported original inspected merchant payment required");
  await trx.raw("select merchant_assert_shipping_accounting(?)", [
    enrollment.id,
  ]);
  const original = enrollment.funding;
  if (
    !["pp_stripe_stripe", "pp_iyzico_iyzico", "pp_moyasar_moyasar"].includes(
      original.payment.provider_id,
    ) ||
    original.pin.environment !== "test" ||
    original.pin.session_id !== original.payment.payment_session_id
  )
    throw Error("Original pinned test account required");
  const nativeLines = (
    await trx.raw("select * from merchant_refund_lines(?)", [orderId])
  ).rows;
  const allocation = (
    await trx.raw(
      "select merchant_refund_allocation(?,?::jsonb,?) allocation",
      [orderId, JSON.stringify(inspection.items), refundShipping],
    )
  ).rows[0].allocation;
  const roundingComponents = (
    await trx.raw(
      'select component_key,raw_minor::text,net_minor::text,rounding_delta_minor::text from merchant_refund_paid_buckets(?) order by component_key collate "C"',
      [orderId],
    )
  ).rows;
  const reserved = await trx("merchant_partial_refund as r")
    .leftJoin("merchant_partial_refund_effect as e", "e.id", "r.id")
    .where({ "r.order_id": orderId })
    .select("r.items", "r.inspection_id", "e.id as effect_id");
  const revision = (
    await trx.raw("select merchant_return_revision(?) revision", [orderId])
  ).rows[0].revision;
  const sequentialMoyasar =
    original.payment.provider_id === "pp_moyasar_moyasar" &&
    (await moyasarSequentialRefundsInstalled(trx));
  const payload = {
    order_id: orderId,
    inspection_id: inspectionId,
    revision,
    ...allocation,
    rounding_policy: "largest_remainder_original_capture_v1",
    rounding_adjusted: roundingComponents.some(
      (b: any) => !/^[-+]?0(?:\.0+)?$/.test(b.rounding_delta_minor),
    ),
    rounding_components: roundingComponents,
    provider_id: original.payment.provider_id,
    refund_command_limit:
      original.payment.provider_id === "pp_stripe_stripe" || sequentialMoyasar
        ? 99
        : 1,
    refund_shipping: refundShipping,
    execution_enabled: false as const,
    execution_available:
      process.env.MERCHANT_PARTIAL_REFUNDS_ENABLED === "true" &&
      (original.payment.provider_id === "pp_stripe_stripe" ||
        (!!(await trx("merchant_regional_partial_refund_install").first()) &&
          (sequentialMoyasar ? reserved.length < 99 : reserved.length === 0) &&
          ["pp_iyzico_iyzico", "pp_moyasar_moyasar"].includes(
            original.payment.provider_id,
          ) &&
          (original.payment.provider_id !== "pp_iyzico_iyzico" ||
            !!original.pin.configuration.refundIp))) &&
      nativeLines.every(
        (l) => Number(l.shipped_quantity) === Number(l.quantity),
      ) &&
      !reserved.some((r) => !r.effect_id || r.inspection_id === inspectionId) &&
      !!(await trx("merchant_partial_refund_install").first()),
    refund_revision: (
      await trx.raw("select merchant_partial_refund_revision(?) revision", [
        orderId,
      ])
    ).rows[0].revision,
  };
  return {
    ...payload,
    preview_hash: createHash("sha256")
      .update(JSON.stringify({ payload, funding: original, inspection }))
      .digest("hex"),
  };
}
