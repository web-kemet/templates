import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  sendOrderNotification,
  type RenderedEmail,
} from "../send-rendered-email";
import type { EmailProvider } from "../email-provider-configuration";
/** Caller has already committed its unique dispatch. Never retry this function after uncertainty. */
export async function deliverClaimedEmail(
  scope: MedusaContainer,
  table:
    | "merchant_order_email"
    | "merchant_shipment_email"
    | "merchant_native_order_email"
    | "merchant_refund_email",
  kind: "paid-receipt-v1" | "shipment-receipt-v1" | "refund-result-v1",
  orderId: string,
  payload: { to: string; message: RenderedEmail },
  delivery: { provider: EmailProvider; from: string },
) {
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  try {
    await sendOrderNotification(
      scope,
      payload.to,
      payload.message,
      orderId,
      delivery,
      kind,
    );
    const changed = await db(table)
      .where({ order_id: orderId, state: "unknown" })
      .update({ state: "accepted", accepted_at: db.raw("clock_timestamp()") });
    return {
      state: changed === 1 ? ("accepted" as const) : ("unknown" as const),
    };
  } catch {
    return { state: "unknown" as const };
  }
}
