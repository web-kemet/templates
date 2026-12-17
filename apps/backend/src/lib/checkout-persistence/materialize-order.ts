import type {
  MedusaContainer,
  CreateOrderDTO,
  IOrderModuleService,
} from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import {
  checkoutOrderQuoteHash,
  assertCheckoutOrderQuoteMatches,
} from "./order-quote";

/**
 * Internal initial order materialization, NOT complete checkout/fulfillment authorization.
 * Creates through the public native order API with DB-enforced quote+identity binding.
 * No raw card/crypto transaction, inventory, cart completion or customer notification here.
 * No HTTP route invokes this; activation remains closed until the whole coordinator works.
 * Native failures are never automatically compensated by deleting a committed bound order.
 */
export async function materializeAdmissionOrder(
  scope: MedusaContainer,
  admissionId: string,
) {
  if (!/^goa_[a-f0-9]{64}$/.test(admissionId))
    throw Error("Invalid order admission identity");
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  const orderService = scope.resolve<IOrderModuleService>(Modules.ORDER);
  const journal = await db("gateway_order_admission")
    .where({ id: admissionId })
    .first();
  const frozen = await db("gateway_admission_freeze")
    .where({ admission_id: admissionId })
    .first();
  if (!journal || !frozen || frozen.cart_id !== journal.cart_id)
    throw Error("Order admission unavailable");
  const q = journal.quote;
  // Reconstruct a canonical DTO and verify its journal hash before native work. This
  // is stored evidence, not catalog re-pricing or an HTTP-provided CreateOrderDTO.
  const source = {
    id: journal.cart_id,
    ...q?.header,
    ...q?.totals,
    shipping_address: q?.shipping_address,
    billing_address: q?.billing_address,
    items: q?.items,
    shipping_methods: q?.shipping_methods,
    credit_lines: q?.credit_lines,
  };
  if (checkoutOrderQuoteHash(source) !== journal.quote_hash)
    throw Error("Order admission quote corrupted");
  const relations = [
    "shipping_address",
    "billing_address",
    "items",
    "items.tax_lines",
    "items.adjustments",
    "shipping_methods",
    "shipping_methods.tax_lines",
    "shipping_methods.adjustments",
    "credit_lines",
    "summary",
  ];
  const readBound = async () => {
    const bound = await db("gateway_admission_order")
      .where({ admission_id: admissionId })
      .first();
    if (!bound) return null;
    const links = await db("order_cart")
      .where({ cart_id: journal.cart_id })
      .orWhere({ order_id: bound.order_id });
    if (
      links.length !== 1 ||
      links[0].deleted_at ||
      links[0].order_id !== bound.order_id ||
      links[0].cart_id !== journal.cart_id
    )
      throw Error("Native bound order link unavailable or changed");
    const order = await orderService.retrieveOrder(bound.order_id, {
      relations,
    });
    assertCheckoutOrderQuoteMatches(source, JSON.parse(JSON.stringify(order)));
    return {
      phase: "materialized" as const,
      admission_id: admissionId,
      order_id: order.id,
    };
  };
  const replay = await readBound();
  if (replay) return replay;
  // The database trigger must bind generated identity BEFORE any parent row commits.
  const guards = await db.raw(
    `select count(*)::integer as n from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname=current_schema() and c.relname='order' and t.tgname in ('gateway_bind_admission_order','gateway_order_quote_check','gateway_order_no_truncate') and t.tgenabled='O'`,
  );
  if (guards.rows[0]?.n !== 3) throw Error("Native order guards unavailable");
  const input = {
    ...q.header,
    shipping_address: q.shipping_address,
    billing_address: q.billing_address,
    items: q.items,
    shipping_methods: q.shipping_methods,
    credit_lines: q.credit_lines,
    no_notification: true,
    metadata: { gateway_admission_id: admissionId },
  } as unknown as CreateOrderDTO;
  try {
    await orderService.createOrders(JSON.parse(JSON.stringify(input)));
  } catch (error) {
    // An ambiguous acknowledgement is READ-only reconciliation: never another create.
    // A race loser may also resolve the winning binding once it is committed.
    const committed = await readBound();
    if (committed) return committed;
    throw error;
  }
  const result = await readBound();
  if (!result) throw Error("Native order binding unavailable after create");
  return result;
}
