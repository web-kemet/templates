import { createHash } from "node:crypto";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { nativeEmailConfiguration } from "./configuration";
import { originalPaymentMessage, type OriginalPaymentSource } from "./message";
import { deliverClaimedEmail } from "./deliver";
type NativeSource = OriginalPaymentSource & {
  payment_id: string;
  captured_at: string;
  provider_id: string;
};
/** Reads committed native accounting only. Does not inspect/call a payment provider or change native rows. */
export async function dispatchNativePaidEmail(scope: MedusaContainer) {
  const config = nativeEmailConfiguration();
  if (!config) return { state: "disabled" as const };
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  const claim = await db.transaction(async (trx) => {
    const row = await trx("order as o")
      .join("order_payment_collection as l", "l.order_id", "o.id")
      .join(
        "payment as p",
        "p.payment_collection_id",
        "l.payment_collection_id",
      )
      .whereNull("o.deleted_at")
      .whereNull("l.deleted_at")
      .whereNull("p.deleted_at")
      .whereNotNull("p.captured_at")
      .where("p.captured_at", ">=", config.since)
      .whereIn("p.provider_id", [
        "pp_stripe_stripe",
        "pp_moyasar_moyasar",
        "pp_iyzico_iyzico",
      ])
      .whereNotExists(
        trx("merchant_native_order_email as m")
          .select(trx.raw("1"))
          .whereRaw("m.order_id=o.id"),
      )
      .whereRaw("merchant_native_email_source(o.id) is not null")
      .select(
        "o.id",
        trx.raw("merchant_native_email_source(o.id)::text as source_text"),
      )
      .orderBy("p.captured_at")
      .orderBy("o.id")
      .forUpdate("o")
      .skipLocked()
      .first();
    if (!row) return null;
    const source = JSON.parse(row.source_text) as NativeSource;
    const sourceHash = createHash("sha256")
      .update(row.source_text)
      .digest("hex");
    let payload: ReturnType<typeof originalPaymentMessage>;
    try {
      payload = originalPaymentMessage(source, config.storeName);
    } catch {
      await trx("merchant_native_order_email")
        .insert({
          order_id: row.id,
          payment_id: source.payment_id,
          source_hash: sourceHash,
          state: "review",
        })
        .onConflict("order_id")
        .ignore();
      return { state: "review" as const };
    }
    const inserted = await trx("merchant_native_order_email")
      .insert({
        order_id: row.id,
        payment_id: source.payment_id,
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
    "merchant_native_order_email",
    "paid-receipt-v1",
    claim.order_id,
    claim.payload,
    { provider: config.provider, from: config.from },
  );
}
