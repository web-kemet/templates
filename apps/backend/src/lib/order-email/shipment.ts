import { createHash } from "node:crypto";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { shipmentEmailConfiguration } from "./configuration";
import { paidOrderMessage, type PaidEmailSource } from "./message";
import { deliverClaimedEmail } from "./deliver";
const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function shipmentMessage(
  row: PaidEmailSource & { shipped_at: Date | string },
  storeName: string,
) {
  const paid = paidOrderMessage(row, storeName); // Same immutable quote/recipient validation, no new customer-address source.
  const date = new Date(row.shipped_at);
  if (!Number.isFinite(date.getTime())) throw Error("Invalid shipment time");
  const ar = String(row.quote.header.locale || "").split("-")[0] === "ar";
  const subject = ar
    ? "سجّل التاجر إرسال طلبك"
    : "Your order was marked as sent";
  const ref = String(row.display_id || row.order_id);
  const lines = ar
    ? [
        storeName,
        `مرجع الطلب: ${ref}`,
        `وقت تسجيل الإرسال (UTC): ${date.toISOString()}`,
        "أكد التاجر إرسال الطلب كاملاً. هذه الرسالة ليست إثبات تسليم من شركة نقل ولا تتضمن موعد وصول أو رابط تتبع.",
      ]
    : [
        storeName,
        `Order reference: ${ref}`,
        `Marked as sent (UTC): ${date.toISOString()}`,
        "The merchant confirmed the full order was sent. This is not a carrier delivery confirmation and does not include an arrival estimate or tracking link.",
      ];
  return {
    to: paid.to,
    message: {
      subject,
      textContent: [subject, ...lines].join("\n\n"),
      htmlContent: `<!doctype html><html lang="${ar ? "ar" : "en"}" dir="${ar ? "rtl" : "ltr"}"><body style="font-family:Arial,sans-serif;color:#123C42;background:#FCFDFD;padding:24px"><h1>${subject}</h1>${lines.map((line) => `<p>${escape(line)}</p>`).join("")}</body></html>`,
    },
  };
}
/** Committed manual-dispatch facts only; no synchronous side effect in the stock/order transaction. */
export async function dispatchShipmentEmail(scope: MedusaContainer) {
  const config = shipmentEmailConfiguration();
  if (!config) return { state: "disabled" as const };
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  const claim = await db.transaction(async (trx) => {
    const row = await trx("merchant_order_dispatch as d")
      .join("gateway_admission_accounting as a", "a.order_id", "d.order_id")
      .join(
        "gateway_admission_paid_event as e",
        "e.admission_id",
        "a.admission_id",
      )
      .join("gateway_order_admission as j", "j.id", "a.admission_id")
      .join("order as o", "o.id", "d.order_id")
      .joinRaw("join fulfillment f on f.id=d.effect->'fulfillment'->>'id'")
      .joinRaw(
        "join order_fulfillment l on l.order_id=d.order_id and l.fulfillment_id=f.id",
      )
      .where("e.type", "gateway.order.paid.v1")
      .where("d.created_at", ">=", config.since)
      .whereNull("o.deleted_at")
      .whereNot("o.status", "canceled")
      .whereNotNull("f.shipped_at")
      .whereNull("f.canceled_at")
      .whereNull("f.deleted_at")
      .whereRaw(
        "to_jsonb(f)=d.effect->'fulfillment' and to_jsonb(l)=d.effect->'link'",
      )
      .whereNotExists(
        trx("merchant_shipment_email as m")
          .select(trx.raw("1"))
          .whereRaw("m.order_id=d.order_id"),
      )
      .whereNotExists(
        trx("merchant_order_refund as r")
          .select(trx.raw("1"))
          .whereRaw("r.order_id=d.order_id"),
      )
      .select(
        "d.id as dispatch_id",
        "d.order_id",
        "j.cart_id",
        "j.quote",
        "j.quote_hash",
        "o.email",
        "o.currency_code",
        "o.display_id",
        "f.shipped_at",
      )
      .orderBy("d.created_at")
      .orderBy("d.order_id")
      .forUpdate("d")
      .skipLocked()
      .first();
    if (!row) return null;
    let payload: ReturnType<typeof shipmentMessage>;
    try {
      payload = shipmentMessage(row, config.storeName);
    } catch {
      await trx("merchant_shipment_email")
        .insert({
          order_id: row.order_id,
          dispatch_id: row.dispatch_id,
          state: "review",
        })
        .onConflict("order_id")
        .ignore();
      return { state: "review" as const };
    }
    const inserted = await trx("merchant_shipment_email")
      .insert({
        order_id: row.order_id,
        dispatch_id: row.dispatch_id,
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
      ? { state: "claimed" as const, order_id: row.order_id, payload }
      : null;
  });
  if (!claim) return { state: "idle" as const };
  if (claim.state === "review") return claim;
  return deliverClaimedEmail(
    scope,
    "merchant_shipment_email",
    "shipment-receipt-v1",
    claim.order_id,
    claim.payload,
    { provider: config.provider, from: config.from },
  );
}
