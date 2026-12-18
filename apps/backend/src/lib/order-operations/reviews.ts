import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { orderOperationsInstalled, reviewDecisionCommand } from "./policy";
const database = (scope: MedusaContainer) =>
  scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
/** Same projection is hashed by all cooperating read/intake/dispatch callers. */
export async function orderReviewRows(trx: Knex.Transaction, id: string) {
  const rows = await trx("merchant_order_operation")
    .where({ order_id: id })
    .select("id", "kind", "state", "result_code", "created_at")
    .orderBy("id")
    .limit(101);
  if (rows.length > 100) throw Error("Review history exceeds safe limits");
  const events = rows.length
    ? await trx("merchant_order_review_event")
        .whereIn(
          "operation_id",
          rows.map((r) => r.id),
        )
        .select("id", "operation_id", "decision", "reason", "created_at")
        .orderBy("sequence")
    : [];
  return rows.map((row) => {
    const history = events.filter((e) => e.operation_id === row.id);
    return history.length
      ? {
          ...row,
          state:
            history.at(-1)!.decision === "withdraw" ? "withdrawn" : "escalated",
          decisions: history,
        }
      : row;
  });
}
function enabled() {
  if (
    !orderOperationsInstalled() ||
    process.env.MERCHANT_ORDER_REVIEW_ENABLED !== "true"
  )
    throw Error("Review decisions unavailable");
}
export async function readOrderReviews(scope: MedusaContainer) {
  enabled();
  return database(scope).transaction(async (trx) => {
    await trx.raw(
      "set transaction isolation level repeatable read, read only;set local statement_timeout='3000ms'",
    );
    if (
      !(await trx("merchant_order_review_install")
        .where({ version: 1 })
        .first())
    )
      throw Error("Review guards unavailable");
    const orders = await trx("gateway_admission_accounting as a")
      .join("order as o", "o.id", "a.order_id")
      .select("o.id", "o.display_id", "o.currency_code")
      .orderBy("a.completed_at", "desc")
      .orderBy("o.id")
      .limit(100);
    const result = [] as Record<string, unknown>[];
    for (const order of orders) {
      const reviews = await orderReviewRows(trx, order.id);
      if (!reviews.length) continue;
      const blocked = !!(await trx("merchant_order_refund")
        .where({ order_id: order.id })
        .select("id")
        .first());
      const revisions = await trx("merchant_order_operation")
        .where({ order_id: order.id })
        .select(
          "id",
          trx.raw("merchant_order_review_revision(id) as revision"),
        );
      result.push({
        ...order,
        financial_command_present: blocked,
        reviews: reviews.map((r) => ({
          ...r,
          revision: revisions.find((v) => v.id === r.id)?.revision,
        })),
      });
    }
    return {
      orders: result,
      order_limit: 100,
      review_limit: 100,
      event_limit: 20,
    };
  });
}
export async function decideOrderReview(
  scope: MedusaContainer,
  actor: string,
  operationId: string,
  raw: unknown,
) {
  enabled();
  const command = reviewDecisionCommand(raw);
  if (
    !/^user_[A-Za-z0-9]+$/.test(actor) ||
    !/^moor_[a-f0-9]{32}$/.test(operationId)
  )
    throw Error("Invalid review decision");
  return database(scope).transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='30000ms';select pg_advisory_xact_lock(76124101)",
    );
    const op = await trx("merchant_order_operation")
      .where({ id: operationId })
      .first();
    if (!op) throw Error("Review unavailable");
    await trx("gateway_admission_accounting")
      .where({ order_id: op.order_id })
      .forUpdate()
      .first();
    const prior = await trx("merchant_order_review_event")
      .where({ operation_id: operationId, command_id: command.command_id })
      .first();
    if (prior) {
      if (
        prior.revision !== command.revision ||
        prior.decision !== command.decision ||
        prior.reason !== command.reason
      )
        throw Error("Review command identity conflict");
      return { id: prior.id, decision: prior.decision, replay: true };
    }
    await trx.raw("select gateway_assert_admission_accounting(?)", [
      (
        await trx("gateway_admission_accounting")
          .where({ order_id: op.order_id })
          .first()
      ).admission_id,
    ]);
    const [row] = await trx("merchant_order_review_event")
      .insert({
        id: "assigned-by-database",
        operation_id: operationId,
        actor_id: actor,
        command_id: command.command_id,
        revision: command.revision,
        decision: command.decision,
        reason: command.reason,
        created_at: new Date(),
      })
      .returning("id");
    return { id: row.id, decision: command.decision, replay: false };
  });
}
