import { assertRecipientAllowed } from "./email-monitoring/service";
import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { emailProviderConfiguration } from "./email-provider-configuration";
import { merchantEmail } from "./email-address";
import { decimal } from "./merchant-reports";
import { emailNotification } from "./send-rendered-email";
export function lifecycleEmailConfiguration(
  env: NodeJS.ProcessEnv = process.env,
) {
  if (
    env.CUSTOMER_LIFECYCLE_EMAIL_ENABLED !== undefined &&
    !["true", "false"].includes(env.CUSTOMER_LIFECYCLE_EMAIL_ENABLED)
  )
    throw Error("Invalid lifecycle email flag");
  if (env.CUSTOMER_LIFECYCLE_EMAIL_ENABLED !== "true") return null;
  const start = env.CUSTOMER_LIFECYCLE_EMAIL_START_AT || "",
    name = env.ORDER_EMAIL_STORE_NAME?.trim() || "";
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(start) ||
    !Number.isFinite(Date.parse(start)) ||
    new Date(start).toISOString() !== start ||
    !name ||
    name.length > 160 ||
    /[\x00-\x1f]/.test(name)
  )
    throw Error("Explicit lifecycle email cutoff/store name required");
  if (
    env.ORDER_SHIPMENT_EMAIL_ENABLED === "true" ||
    env.ORDER_REFUND_EMAIL_ENABLED === "true"
  )
    throw Error(
      "Disable overlapping legacy shipment/refund notices before lifecycle rollout",
    );
  return { ...emailProviderConfiguration(env), start, name };
}
export const lifecycleEventSql = `
 select 'sent:'||f.id as id,l.order_id,'sent'::text kind,f.shipped_at event_at,null::text amount from fulfillment f join order_fulfillment l on l.fulfillment_id=f.id and l.deleted_at is null where f.deleted_at is null and f.canceled_at is null and f.shipped_at is not null
 union all select 'delivered:'||f.id,l.order_id,'delivered',f.delivered_at,null::text from fulfillment f join order_fulfillment l on l.fulfillment_id=f.id and l.deleted_at is null where f.deleted_at is null and f.canceled_at is null and f.delivered_at is not null
 union all select 'return:'||e.id,e.order_id,'return_'||e.action,e.created_at,null::text from merchant_return_event e where e.action in ('approve','reject','inspect')
 union all select 'request:'||r.id,r.order_id,'return_requested',r.created_at,null::text from customer_return_request r
 union all select 'refund:'||r.id,l.order_id,'refund_recorded',r.created_at,coalesce(r.raw_amount->>'value',r.amount::text) from refund r join payment p on p.id=r.payment_id and p.deleted_at is null join order_payment_collection l on l.payment_collection_id=p.payment_collection_id and l.deleted_at is null where r.deleted_at is null and r.status='succeeded' and (select count(*) from order_payment_collection x where x.payment_collection_id=p.payment_collection_id and x.deleted_at is null)=1
`;
const labels: Record<string, [string, string]> = {
  sent: ["Shipment sent", "تم إرسال شحنة"],
  delivered: ["Shipment delivery recorded", "تم تسجيل تسليم شحنة"],
  return_requested: [
    "Return request received for review",
    "تم استلام طلب الإرجاع للمراجعة",
  ],
  return_approve: ["Return approved", "تمت الموافقة على الإرجاع"],
  return_reject: ["Return declined", "تم رفض الإرجاع"],
  return_inspect: ["Returned items inspected", "تم فحص المرتجعات"],
  refund_recorded: ["Refund recorded", "تم تسجيل الاسترداد"],
};
export function lifecycleMessage(
  row: {
    kind: string;
    display_id: string | number;
    event_at: Date | string;
    locale: string | null;
    currency_code: string;
    amount: string | null;
  },
  name: string,
) {
  if (
    !labels[row.kind] ||
    !/^\d+$/.test(String(row.display_id)) ||
    !Number.isFinite(new Date(row.event_at).getTime())
  )
    throw Error("Invalid lifecycle event");
  const ar = row.locale === "ar",
    title = labels[row.kind][ar ? 1 : 0];
  const amount =
    row.kind === "refund_recorded"
      ? `${decimal(row.amount)} ${row.currency_code.toUpperCase()}`
      : "";
  if (amount && !/^[a-z]{3}$/.test(row.currency_code))
    throw Error("Invalid currency");
  const detail = ar
    ? "هذه رسالة عن حدث مسجل، وليست ضماناً للحالة الحالية. طلب الإرجاع لا يعني الموافقة أو استرداد المال، ولا يضمن تسجيل الاسترداد موعد التسوية البنكية."
    : "This notice describes a recorded event, not a guarantee of current status. A return request is not an approval or refund. A recorded refund does not guarantee bank settlement timing.";
  const text = `${name}\n${title}\n${ar ? "الطلب" : "Order"} #${row.display_id}\n${new Date(row.event_at).toISOString()}\n${amount}\n\n${detail}`;
  const escape = (s: string) =>
    s.replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c]!,
    );
  return {
    subject: `${title} — #${row.display_id}`,
    textContent: text,
    htmlContent: `<!doctype html><html lang="${ar ? "ar" : "en"}" dir="${ar ? "rtl" : "ltr"}"><body><h1>${escape(title)}</h1><p>${escape(text).replace(/\n/g, "<br>")}</p></body></html>`,
  };
}
/** One durable attempt per event. Uncertain send outcomes are never automatically retried. */
export async function dispatchLifecycleEmail(scope: MedusaContainer) {
  const config = lifecycleEmailConfiguration();
  if (!config) return { state: "disabled" };
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  const claim = await db.transaction(async (trx) => {
    await trx.raw(
      "set local statement_timeout='8000ms';select pg_advisory_xact_lock(741832902)",
    );
    const row = (
      await trx.raw(
        `with e as (${lifecycleEventSql}) select e.*,o.display_id,o.email,o.locale,o.currency_code from e join "order" o on o.id=e.order_id and o.deleted_at is null and o.is_draft_order=false and o.no_notification=false where e.event_at>=? and e.event_at<clock_timestamp() and not exists(select 1 from customer_lifecycle_notice n where n.id=e.id) order by e.event_at,e.id limit 1`,
        [config.start],
      )
    ).rows[0];
    if (!row) return null;
    let payload;
    try {
      payload = {
        to: merchantEmail(row.email),
        message: lifecycleMessage(row, config.name),
      };
    } catch {
      await trx("customer_lifecycle_notice").insert({
        id: row.id,
        order_id: row.order_id,
        kind: row.kind,
        provider: config.provider,
        state: "review",
      });
      return null;
    }
    await trx("customer_lifecycle_notice").insert({
      id: row.id,
      order_id: row.order_id,
      kind: row.kind,
      provider: config.provider,
      state: "unknown",
    });
    return { row, payload };
  });
  if (!claim) return { state: "idle" };
  try {
    await assertRecipientAllowed(scope, claim.payload.to);
    const notice = await scope
      .resolve(Modules.NOTIFICATION)
      .createNotifications({
        ...emailNotification(claim.payload.to, claim.payload.message),
        from: config.from,
        resource_id: claim.row.order_id,
        resource_type: "order",
        trigger_type: "customer.lifecycle.v1",
        idempotency_key: "customer-lifecycle-v1:" + claim.row.id,
      });
    if (notice.status !== "success" || notice.provider_id !== config.provider)
      throw Error();
    const n = await db("customer_lifecycle_notice")
      .where({ id: claim.row.id, state: "unknown" })
      .update({ state: "accepted", accepted_at: db.raw("clock_timestamp()") });
    return { state: n === 1 ? "accepted" : "unknown" };
  } catch {
    return { state: "unknown" };
  }
}
