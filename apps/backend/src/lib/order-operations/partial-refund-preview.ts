import { createHash } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { orderOperationsInstalled } from "./policy";
import { allocatePartialRefund, refundMinor } from "./partial-refund-amounts";
/** Read-only, deliberately no provider call/admission/financial side effects. */
export async function previewPartialRefund(
  scope: MedusaContainer,
  orderId: string,
  inspectionId: string,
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
    return projectPartialRefundPreview(trx, orderId, inspectionId);
  });
}
/** Shared native projection; caller owns snapshot/transaction isolation. No writes. */
export async function projectPartialRefundPreview(
  trx: Knex.Transaction,
  orderId: string,
  inspectionId: string,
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
  // First bounded adapter: no guessing at discounted/taxed allocations or shipping reimbursement.
  if (
    original.quote.credit_lines?.length ||
    original.quote.items?.some(
      (i: any) => i.tax_lines?.length || i.adjustments?.length,
    ) ||
    original.quote.shipping_methods?.some(
      (s: any) => s.tax_lines?.length || s.adjustments?.length,
    )
  )
    throw Error("Tax/discount allocation requires separate implementation");
  const nativeLines = await trx("order_item as i")
    .join("order_line_item as l", "l.id", "i.item_id")
    .where({ "i.order_id": orderId, "i.version": 1 })
    .whereNull("i.deleted_at")
    .whereNull("l.deleted_at")
    .select(
      "l.id",
      "l.unit_price",
      "l.raw_unit_price",
      "i.quantity",
      "i.shipped_quantity",
      "i.raw_quantity",
    );
  if (
    nativeLines.length !== original.quote.items.length ||
    nativeLines.length < 1 ||
    nativeLines.length > 100
  )
    throw Error("Original refund lines changed");
  const lines = nativeLines.map((l) => {
    const quantity = Number(l.quantity),
      unit = refundMinor(String(l.unit_price));
    if (
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      quantity > 1000000 ||
      refundMinor(String(l.raw_unit_price?.value)) !== unit ||
      String(l.raw_quantity?.value) !== String(quantity)
    )
      throw Error("Original refund line precision mismatch");
    return {
      line_item_id: l.id,
      quantity,
      net_minor: String(unit * BigInt(quantity)),
    };
  });
  const captured = refundMinor(String(original.payment.amount));
  const shipping = (original.quote.shipping_methods || []).reduce(
    (n: bigint, s: any) => n + refundMinor(String(s.amount)),
    0n,
  );
  if (
    lines.reduce((n, l) => n + BigInt(l.net_minor), 0n) + shipping !==
      captured ||
    refundMinor(String(original.quote.totals.total)) !== captured
  )
    throw Error("Original captured quote mismatch");
  const reserved = await trx("merchant_partial_refund as r")
    .leftJoin("merchant_partial_refund_effect as e", "e.id", "r.id")
    .where({ "r.order_id": orderId })
    .select("r.items", "r.inspection_id", "e.id as effect_id");
  const allocation = allocatePartialRefund({
    currency: original.payment.currency_code,
    captured_minor: String(captured),
    other_reserved_minor: "0",
    lines,
    selection: inspection.items.map((i: any) => ({
      line_item_id: i.line_item_id,
      quantity: i.quantity,
    })),
    prior: reserved.flatMap((r) => r.items),
  });
  const revision = (
    await trx.raw("select merchant_return_revision(?) revision", [orderId])
  ).rows[0].revision;
  const payload = {
    order_id: orderId,
    inspection_id: inspectionId,
    revision,
    ...allocation,
    provider_id: original.payment.provider_id,
    refund_command_limit:
      original.payment.provider_id === "pp_stripe_stripe" ? 99 : 1,
    shipping_refund_minor: "0",
    execution_enabled: false as const,
    execution_available:
      process.env.MERCHANT_PARTIAL_REFUNDS_ENABLED === "true" &&
      (original.payment.provider_id === "pp_stripe_stripe" ||
        (!!(await trx("merchant_regional_partial_refund_install").first()) &&
          reserved.length === 0 &&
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
