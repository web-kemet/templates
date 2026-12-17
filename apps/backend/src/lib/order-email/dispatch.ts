import { createHash } from "node:crypto";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { orderEmailConfiguration } from "./configuration";
import { paidOrderMessage } from "./message";
import { sendOrderNotification } from "../send-rendered-email";
/** One paid source per tick. Commit dispatch BEFORE HTTP; an unknown outcome is never automatically resent. */
export async function dispatchPaidOrderEmail(scope: MedusaContainer) {
  const config = orderEmailConfiguration();
  if (!config) return { state: "disabled" as const };
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  const claim = await db.transaction(async (trx) => {
    const row = await trx("gateway_admission_accounting as a")
      .join(
        "gateway_admission_paid_event as e",
        "e.admission_id",
        "a.admission_id",
      )
      .join("gateway_order_admission as j", "j.id", "a.admission_id")
      .join("order as o", "o.id", "a.order_id")
      .where("e.type", "gateway.order.paid.v1")
      .where("a.completed_at", ">=", config.since)
      .whereNull("o.deleted_at")
      .whereNot("o.status", "canceled")
      .whereNotExists(
        trx("merchant_order_email as m")
          .select(trx.raw("1"))
          .whereRaw("m.order_id=a.order_id"),
      )
      .whereNotExists(
        trx("merchant_order_refund as r")
          .select(trx.raw("1"))
          .whereRaw("r.order_id=a.order_id"),
      )
      .select(
        "a.order_id",
        "a.admission_id",
        "j.cart_id",
        "j.quote",
        "j.quote_hash",
        "o.display_id",
        "o.email",
        "o.currency_code",
      )
      .orderBy("a.completed_at")
      .orderBy("a.order_id")
      .forUpdate("a")
      .skipLocked()
      .first();
    if (!row) return null;
    let payload: ReturnType<typeof paidOrderMessage>;
    try {
      payload = paidOrderMessage(row, config.storeName);
    } catch {
      await trx("merchant_order_email")
        .insert({ order_id: row.order_id, state: "review" })
        .onConflict("order_id")
        .ignore();
      return { state: "review" as const };
    }
    const inserted = await trx("merchant_order_email")
      .insert({
        order_id: row.order_id,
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
  try {
    await sendOrderNotification(
      scope,
      claim.payload.to,
      claim.payload.message,
      claim.order_id,
      { provider: config.provider, from: config.from },
    );
    await db("merchant_order_email")
      .where({ order_id: claim.order_id, state: "unknown" })
      .update({ state: "accepted", accepted_at: db.raw("clock_timestamp()") });
    return { state: "accepted" as const };
  } catch {
    return { state: "unknown" as const };
  }
}
