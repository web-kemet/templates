import { orderOperationsInstalled } from "./order-operations/policy";
import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { randomBytes } from "node:crypto";
import { decimal } from "./merchant-reports";
const dbFor = (scope: MedusaContainer) =>
  scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
export function orderOwner(customer: string, order: string) {
  if (
    !/^cus_[A-Za-z0-9]{1,100}$/.test(customer) ||
    !/^order_[A-Za-z0-9]{1,100}$/.test(order)
  )
    throw Error("Unavailable");
}
export async function readCustomerOrder(
  scope: MedusaContainer,
  customer: string,
  id: string,
) {
  orderOwner(customer, id);
  return dbFor(scope).transaction(async (trx) => {
    await trx.raw(
      "set transaction isolation level repeatable read,read only;set local statement_timeout='5000ms'",
    );
    const order = await trx("order")
      .where({ id, customer_id: customer, is_draft_order: false })
      .whereNull("deleted_at")
      .first(
        "id",
        "display_id",
        "currency_code",
        "status",
        "created_at",
        "version",
      );
    if (!order) throw Error("Unavailable");
    const summary = await trx("order_summary")
      .where({ order_id: id, version: order.version })
      .whereNull("deleted_at")
      .first("totals");
    if (!summary) throw Error("Incomplete accounting");
    const amount = (key: string) =>
      decimal(
        String(
          summary.totals["raw_" + key]?.value ??
            summary.totals[key] ??
            "missing",
        ),
      );
    const items = await trx("order_item as i")
      .join("order_line_item as l", "l.id", "i.item_id")
      .where({ "i.order_id": id, "i.version": order.version })
      .whereNull("i.deleted_at")
      .whereNull("l.deleted_at")
      .select(
        "l.id",
        trx.raw("left(l.title,200) title"),
        trx.raw("i.quantity::text quantity"),
        trx.raw("i.shipped_quantity::text shipped_quantity"),
      )
      .limit(101);
    const shipments = await trx("order_fulfillment as l")
      .join("fulfillment as f", "f.id", "l.fulfillment_id")
      .where({ "l.order_id": id })
      .whereNull("l.deleted_at")
      .whereNull("f.deleted_at")
      .select(
        "f.id",
        "f.created_at",
        "f.shipped_at",
        "f.delivered_at",
        "f.canceled_at",
      )
      .orderBy("f.created_at")
      .limit(101);
    // No internal actor IDs, provider credentials, signatures, risk decisions or request baselines.
    const returns = await trx("merchant_return_event")
      .where({ order_id: id })
      .select("request_id", "action", "items", "created_at")
      .orderBy("sequence")
      .limit(101);
    const requests = await trx("customer_return_request")
      .where({ order_id: id, customer_id: customer })
      .select("id", "line_item_id", "quantity", "created_at")
      .orderBy("created_at")
      .limit(101);
    // Native refunds cover full and partial refunds alike; pending merchant commands
    // are shown separately only until their native effect is recorded.
    const ambiguousFunding = await trx("order_payment_collection as l")
      .where({ "l.order_id": id })
      .whereNull("l.deleted_at")
      .whereRaw(
        "(select count(*) from order_payment_collection x where x.payment_collection_id=l.payment_collection_id and x.deleted_at is null)<>1",
      )
      .first("l.order_id");
    if (ambiguousFunding) throw Error("Ambiguous order funding");
    const recordedRefunds = await trx("refund as r")
      .join("payment as p", "p.id", "r.payment_id")
      .join(
        "order_payment_collection as l",
        "l.payment_collection_id",
        "p.payment_collection_id",
      )
      .where({ "l.order_id": id })
      .whereNull("r.deleted_at")
      .whereNull("p.deleted_at")
      .whereNull("l.deleted_at")
      .select(
        trx.raw("coalesce(r.raw_amount->>'value',r.amount::text) amount"),
        trx.raw("'recorded'::text status"),
        "r.created_at",
        "r.created_at as recorded_at",
      )
      .orderBy("r.created_at")
      .limit(101);
    const pendingRefunds = await trx("merchant_partial_refund as r")
      .leftJoin("merchant_partial_refund_effect as e", "e.id", "r.id")
      .leftJoin("merchant_partial_refund_confirmation as c", "c.id", "r.id")
      .where({ "r.order_id": id })
      .whereNull("e.id")
      .select(
        trx.raw("r.amount::text amount"),
        trx.raw(
          "case when c.id is not null then 'accounting_pending' when (select o.state from merchant_partial_refund_observation o where o.refund_id=r.id order by o.sequence desc limit 1) in ('unknown','review_required') then 'review_required' else 'processing' end status",
        ),
        "r.created_at",
        trx.raw("null::timestamptz recorded_at"),
      )
      .limit(101);
    const pendingFullRefunds = await trx("merchant_order_refund as r")
      .leftJoin("merchant_order_refund_effect as e", "e.id", "r.id")
      .leftJoin("merchant_order_refund_confirmation as c", "c.id", "r.id")
      .where({ "r.order_id": id })
      .whereNull("e.id")
      .select(
        trx.raw("r.amount::text amount"),
        trx.raw(
          "case when c.id is not null then 'accounting_pending' when (select o.state from merchant_order_refund_observation o where o.refund_id=r.id order by o.id desc limit 1) in ('unknown','review_required') then 'review_required' else 'processing' end status",
        ),
        "r.created_at",
        trx.raw("null::timestamptz recorded_at"),
      )
      .limit(101);
    const refunds = [
      ...recordedRefunds,
      ...pendingRefunds,
      ...pendingFullRefunds,
    ]
      .map((r) => ({ ...r, amount: decimal(r.amount) }))
      .sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
      );
    if (
      [items, shipments, returns, requests, refunds].some(
        (rows) => rows.length > 100,
      )
    )
      throw Error("Order detail exceeds supported limits");
    const enrolled = !!(await trx("merchant_partial_dispatch")
      .where({ order_id: id })
      .first("id"));
    const mayRequest =
      orderOperationsInstalled() &&
      process.env.CUSTOMER_RETURNS_ENABLED === "true" &&
      process.env.MERCHANT_RETURNS_ENABLED === "true" &&
      enrolled &&
      order.status !== "canceled" &&
      order.version === 1 &&
      !(await trx("merchant_order_refund").where({ order_id: id }).first("id"));
    const active = (
      await trx.raw(
        `select v->>'line_item_id' line_item_id,sum((v->>'quantity')::numeric)::text quantity from merchant_return_event e,jsonb_array_elements(e.items) v where e.order_id=? and e.action='request' and not exists(select 1 from merchant_return_event rejected where rejected.order_id=e.order_id and rejected.request_id=e.request_id and rejected.action='reject') group by v->>'line_item_id'`,
        [id],
      )
    ).rows;
    const customerItems = items.map((i) => ({
      ...i,
      available_return_quantity: availableReturnQuantity(
        i.shipped_quantity,
        active
          .filter((r: any) => r.line_item_id === i.id)
          .map((r: any) => r.quantity),
        requests.some((r) => r.line_item_id === i.id),
        !!mayRequest,
      ),
    }));
    const ordered = items.reduce((n, i) => n + Number(i.quantity), 0),
      shipped = items.reduce((n, i) => n + Number(i.shipped_quantity), 0);
    return {
      order: {
        ...order,
        original_total: amount("original_order_total"),
        current_total: amount("current_order_total"),
        paid_total: amount("paid_total"),
        refunded_total: amount("refunded_total"),
      },
      items: customerItems,
      shipping_status:
        shipped <= 0
          ? "not_shipped"
          : shipped < ordered
            ? "partially_shipped"
            : "shipped",
      shipments,
      returns: returns.map((e) => ({
        ...e,
        items: (Array.isArray(e.items) ? e.items : []).map((i: any) => ({
          line_item_id: i.line_item_id,
          quantity: i.quantity,
          ...(e.action === "inspect"
            ? { restockable: i.restockable, damaged: i.damaged }
            : {}),
        })),
      })),
      requests,
      refunds,
      return_requests_enabled: customerItems.some(
        (i) => i.available_return_quantity > 0,
      ),
    };
  });
}
export async function requestCustomerReturn(
  scope: MedusaContainer,
  customer: string,
  id: string,
  raw: unknown,
) {
  orderOwner(customer, id);
  const b = raw as Record<string, unknown>;
  if (
    !b ||
    Object.keys(b).sort().join() !== "line_item_id,quantity" ||
    typeof b.line_item_id !== "string" ||
    !/^ordli_[A-Za-z0-9]{1,100}$/.test(b.line_item_id) ||
    !Number.isSafeInteger(b.quantity) ||
    Number(b.quantity) < 1 ||
    Number(b.quantity) > 1000000
  )
    throw Error("Invalid request");
  if (
    !orderOperationsInstalled() ||
    process.env.CUSTOMER_RETURNS_ENABLED !== "true" ||
    process.env.MERCHANT_RETURNS_ENABLED !== "true"
  )
    throw Error("Returns unavailable");
  return dbFor(scope).transaction(async (trx) => {
    await trx.raw(
      "set local statement_timeout='5000ms';select pg_advisory_xact_lock(76124101)",
    );
    await trx.raw("select pg_advisory_xact_lock(hashtextextended(?,74001))", [
      customer,
    ]);
    const order = await trx("order")
      .where({ id, customer_id: customer, is_draft_order: false })
      .whereNull("deleted_at")
      .whereNot("status", "canceled")
      .first("version");
    if (
      !order ||
      !(await trx("merchant_partial_dispatch")
        .where({ order_id: id })
        .first("id"))
    )
      throw Error("Unavailable");
    const item = await trx("order_item")
      .where({ order_id: id, item_id: b.line_item_id, version: order.version })
      .whereNull("deleted_at")
      .first("shipped_quantity");
    if (!item || Number(item.shipped_quantity) < Number(b.quantity))
      throw Error("Only shipped units may be requested");
    const prior = await trx("customer_return_request")
      .where({ order_id: id, line_item_id: b.line_item_id })
      .first("id", "quantity");
    if (prior) {
      if (prior.quantity !== b.quantity)
        throw Error("A request already exists; contact the store");
      return { id: prior.id, replay: true };
    }
    const [{ n }] = await trx("customer_return_request")
      .where({ customer_id: customer })
      .whereRaw("created_at>now()-interval '1 hour'")
      .count("* as n");
    if (Number(n) >= 20) throw Error("Try later");
    if (
      order.version !== 1 ||
      (await trx("merchant_order_refund").where({ order_id: id }).first("id"))
    )
      throw Error("Return workflow unavailable for this order");
    const used = (
      await trx.raw(
        `select coalesce(sum((v->>'quantity')::numeric),0)::text used from merchant_return_event e,jsonb_array_elements(e.items) v where e.order_id=? and e.action='request' and v->>'line_item_id'=? and not exists(select 1 from merchant_return_event rejected where rejected.order_id=e.order_id and rejected.request_id=e.request_id and rejected.action='reject')`,
        [id, String(b.line_item_id)],
      )
    ).rows[0].used;
    if (Number(used) + Number(b.quantity) > Number(item.shipped_quantity))
      throw Error("Return already requested");
    const requestId = randomBytes(16).toString("hex");
    await trx("customer_return_request").insert({
      id: requestId,
      order_id: id,
      customer_id: customer,
      line_item_id: b.line_item_id,
      quantity: b.quantity,
    });
    return { id: requestId, replay: false };
  });
}

/** Match review-only intake: one immutable customer request per line; no fractional units. */
export function availableReturnQuantity(
  shipped: unknown,
  active: unknown[],
  hasRequest: boolean,
  enabled: boolean,
) {
  if (!enabled || hasRequest) return 0;
  const q = Number(shipped),
    used = active.reduce<number>((n, v) => n + Number(v), 0);
  if (
    !Number.isSafeInteger(q) ||
    q < 0 ||
    !active.every((v) => Number.isSafeInteger(Number(v)) && Number(v) >= 0) ||
    !Number.isSafeInteger(used)
  )
    throw Error("Invalid return quantities");
  return Math.max(0, q - used);
}
