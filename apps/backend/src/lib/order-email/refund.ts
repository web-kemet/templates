import { createHash } from "node:crypto";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { refundEmailConfiguration } from "./configuration";
import { originalPaymentMessage, type OriginalPaymentSource } from "./message";
import { deliverClaimedEmail } from "./deliver";
type RefundSource = OriginalPaymentSource & {
  refund_id: string;
  kind: "refund" | "cancel";
  completed_at: string;
};
const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function refundResultMessage(source: RefundSource, storeName: string) {
  const validated = originalPaymentMessage(source, storeName);
  if (
    !["cancel", "refund"].includes(source.kind) ||
    !Number.isFinite(Date.parse(source.completed_at))
  )
    throw Error("Invalid refund notice source");
  const ar = String(source.locale || "").split("-")[0] === "ar",
    cancel = source.kind === "cancel";
  const subject = ar
    ? cancel
      ? "تم إلغاء طلبك وتسجيل الاسترداد"
      : "تم تسجيل استرداد دفعتك"
    : cancel
      ? "Your order was canceled and a refund recorded"
      : "Your refund was recorded";
  const lines = ar
    ? [
        storeName,
        `مرجع الطلب: ${source.display_id || source.order_id}`,
        `مبلغ الاسترداد الكامل المسجل: ${source.amount} ${String(source.currency).toUpperCase()}`,
        "أكد مزود الدفع الاسترداد وثُبّت في حسابات المتجر. قد يستغرق ظهوره لدى البنك وقتاً؛ هذه الرسالة لا تؤكد وصول الأموال إلى حسابك.",
      ]
    : [
        storeName,
        `Order reference: ${source.display_id || source.order_id}`,
        `Full refund recorded: ${source.amount} ${String(source.currency).toUpperCase()}`,
        "The payment provider confirmed the refund and the store recorded it. Your bank may take time to post it; this message does not confirm funds have reached your account.",
      ];
  return {
    to: validated.to,
    message: {
      subject,
      textContent: [subject, ...lines].join("\n\n"),
      htmlContent: `<!doctype html><html lang="${ar ? "ar" : "en"}" dir="${ar ? "rtl" : "ltr"}"><body><h1>${subject}</h1>${lines.map((l) => `<p>${escape(l)}</p>`).join("")}</body></html>`,
    },
  };
}
/** Consumes committed confirmed full-refund effects; never invokes a payment operation. */
/** No provider inspection or monetary dispatch: confirmed accounting effects only. */
export async function dispatchRefundEmail(scope: MedusaContainer) {
  const config = refundEmailConfiguration();
  if (!config) return { state: "disabled" as const };
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  const claim = await db.transaction(async (trx) => {
    const row = await trx("merchant_order_refund_effect as e")
      .where("e.created_at", ">=", config.since)
      .whereNotExists(
        trx("merchant_refund_email as m")
          .select(trx.raw("1"))
          .whereRaw("m.order_id=e.order_id"),
      )
      .whereRaw("merchant_refund_email_source(e.order_id) is not null")
      .select(
        "e.order_id as id",
        trx.raw(
          "merchant_refund_email_source(e.order_id)::text as source_text",
        ),
      )
      .orderBy("e.created_at")
      .orderBy("e.order_id")
      .forUpdate("e")
      .skipLocked()
      .first();
    if (!row) return null;
    const source = JSON.parse(row.source_text) as RefundSource;
    const sourceHash = createHash("sha256")
      .update(row.source_text)
      .digest("hex");
    let payload: ReturnType<typeof refundResultMessage>;
    try {
      payload = refundResultMessage(source, config.storeName);
    } catch {
      await trx("merchant_refund_email")
        .insert({
          order_id: row.id,
          refund_id: source.refund_id,
          source_hash: sourceHash,
          state: "review",
        })
        .onConflict("order_id")
        .ignore();
      return { state: "review" as const };
    }
    const inserted = await trx("merchant_refund_email")
      .insert({
        order_id: row.id,
        refund_id: source.refund_id,
        source_hash: sourceHash,
        state: "unknown",
        message_hash: createHash("sha256")
          .update(
            JSON.stringify({
              provider: config.provider,
              from: config.from,
              ...payload,
            }),
          )
          .digest("hex"),
      })
      .onConflict("order_id")
      .ignore()
      .returning("order_id");
    return inserted.length
      ? { state: "claimed" as const, order_id: row.id, payload }
      : null;
  });
  if (!claim) return { state: "idle" as const };
  if (claim.state === "review") return claim;
  return deliverClaimedEmail(
    scope,
    "merchant_refund_email",
    "refund-result-v1",
    claim.order_id,
    claim.payload,
    { provider: config.provider, from: config.from },
  );
}
