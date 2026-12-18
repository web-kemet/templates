import { orderReviewRows } from "./reviews";
import { randomUUID } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { orderOperationsInstalled, type OrderOperationKind } from "./policy";
import { dispatchRevision } from "./manual-dispatch";
const database = (scope: MedusaContainer) =>
  scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
function assertInstalled() {
  if (!orderOperationsInstalled())
    throw Error("Order review intake unavailable");
}
export async function readOrderOperations(scope: MedusaContainer) {
  assertInstalled();
  // Single snapshot: no inconsistent status/revision pairs across separate queries.
  return database(scope).transaction(async (trx) => {
    await trx.raw("set transaction isolation level repeatable read, read only");
    const orders = await trx("gateway_admission_accounting as a")
      .join("order as o", "o.id", "a.order_id")
      .select(
        "a.order_id",
        "a.admission_id",
        "a.completed_at",
        "o.currency_code",
        "o.display_id",
      )
      .orderBy("a.completed_at", "desc")
      .limit(100);
    const result: Record<string, unknown>[] = [];
    for (const row of orders) {
      const operations = await orderReviewRows(trx, row.order_id);
      const dispatch = await trx("merchant_order_dispatch")
        .where({ order_id: row.order_id })
        .first();
      const delivery = await trx("merchant_order_delivery")
        .where({ order_id: row.order_id })
        .select("created_at")
        .first();
      const partial = await trx("merchant_partial_dispatch")
        .where({ order_id: row.order_id })
        .select("id", "effect")
        .orderBy("sequence", "desc")
        .first();
      result.push({
        ...row,
        payment_state: "paid",
        delivered_at: delivery?.created_at || null,
        lifecycle_state: delivery
          ? "delivered"
          : partial
            ? partial.effect.order_items.every(
                (i: any) => i.shipped_quantity === i.quantity,
              )
              ? "shipped"
              : "partially_shipped"
            : dispatch
              ? "shipped"
              : operations.some((op) => op.state !== "withdrawn")
                ? "review_required"
                : "pending",
        fulfillment_id: dispatch?.effect.fulfillment.id || null,
        revision: dispatchRevision(
          row.order_id,
          operations,
          dispatch?.id || partial?.id || null,
        ),
        operations,
      });
    }
    return {
      orders: result,
      execution_enabled:
        process.env.MERCHANT_MANUAL_DISPATCH_ENABLED === "true",
      mode: "manual_dispatch_and_review",
    };
  });
}
/** Durable review requests, NOT fulfillment or refund execution. No provider calls. */
export async function requestOrderOperation(
  scope: MedusaContainer,
  actorId: string,
  orderId: string,
  command: { kind: OrderOperationKind; command_id: string; revision: string },
) {
  assertInstalled();
  if (
    !/^order_[A-Za-z0-9]+$/.test(orderId) ||
    !/^user_[A-Za-z0-9]+$/.test(actorId) ||
    !["fulfill", "refund", "cancel"].includes(command.kind) ||
    !/^[a-f0-9]{32}$/.test(command.command_id) ||
    !/^[a-f0-9]{64}$/.test(command.revision)
  )
    throw Error("Invalid order review request");
  return database(scope).transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='30000ms';select pg_advisory_xact_lock(76124101)",
    );
    const accounted = await trx("gateway_admission_accounting")
      .where({ order_id: orderId })
      .forUpdate()
      .first();
    if (!accounted) throw Error("Accounted order required");
    const prior = await trx("merchant_order_operation")
      .where({ order_id: orderId, command_id: command.command_id })
      .first();
    if (prior) {
      if (prior.kind !== command.kind || prior.revision !== command.revision)
        throw Error("Command identity conflict");
      return {
        operation: publicOperation(prior),
        replay: true,
        execution_enabled: false,
      };
    }
    const operations = await orderReviewRows(trx, orderId);
    const dispatch = await trx("merchant_order_dispatch")
      .where({ order_id: orderId })
      .first();
    const partial = await trx("merchant_partial_dispatch")
      .where({ order_id: orderId })
      .select("id")
      .orderBy("sequence", "desc")
      .first();
    if (
      dispatchRevision(
        orderId,
        operations,
        dispatch?.id || partial?.id || null,
      ) !== command.revision
    )
      throw Error("Reload order before requesting review");
    const sameKind = operations.find(
      (op) => op.kind === command.kind && op.state !== "withdrawn",
    );
    if (sameKind) throw Error("This operation already requires review");
    // Revalidate paid evidence; never use this request as an accounting authority.
    await trx.raw("select gateway_assert_admission_accounting(?)", [
      accounted.admission_id,
    ]);
    const row = {
      id: `moor_${randomUUID().replace(/-/g, "")}`,
      order_id: orderId,
      actor_id: actorId,
      kind: command.kind,
      revision: command.revision,
      command_id: command.command_id,
      state: "review_required",
      result_code: "lifecycle_execution_not_enabled",
    };
    const [saved] = await trx("merchant_order_operation")
      .insert(row)
      .returning("*");
    return {
      operation: publicOperation(saved),
      replay: false,
      execution_enabled: false,
    };
  });
}
function publicOperation(row: Record<string, unknown>) {
  return {
    id: row.id,
    order_id: row.order_id,
    kind: row.kind,
    state: row.state,
    result_code: row.result_code,
    created_at: row.created_at,
  };
}
