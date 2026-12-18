// Native admission review decisions are non-executing; no provider transport is touched.
const assert = require("node:assert/strict");
module.exports = async function ({ container, orderId }) {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  const { ContainerRegistrationKeys } = require("@medusajs/framework/utils"),
    db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION),
    base = process.env.CHECKOUT_MERCHANT_MODULE_ROOT,
    lib = (n) => require(base + "/lib/order-operations/" + n + ".js");
  process.env.MERCHANT_ORDER_REVIEW_ENABLED = "true";
  await db.transaction((trx) =>
    lib("review-guards").installOrderReviewGuards(trx),
  );
  const { readOrderReviews, decideOrderReview } = lib("reviews"),
    { readOrderOperations, requestOrderOperation } = lib("service"),
    actor = "user_synthetic";
  const view = async () =>
    (await readOrderOperations(container)).orders.find(
      (o) => o.order_id === orderId,
    );
  const review = async (id) =>
    (await readOrderReviews(container)).orders
      .find((o) => o.id === orderId)
      .reviews.find((r) => r.id === id);
  const initial = await view(),
    beforeRevision = (
      await lib("partial-dispatch").readPartialDispatches(container)
    ).orders.find((o) => o.id === orderId).revision;
  const stocks = await db("inventory_level").select("*").orderBy("id"),
    transactions = await db("order_transaction")
      .where({ order_id: orderId })
      .orderBy("id");
  const requested = await requestOrderOperation(container, actor, orderId, {
      command_id: "a".repeat(32),
      revision: initial.revision,
      kind: "cancel",
    }),
    id = requested.operation.id;
  assert.ok(
    !(
      await lib("partial-dispatch").readPartialDispatches(container)
    ).orders.some((o) => o.id === orderId && o.revision),
  );
  const command = {
    command_id: "b".repeat(32),
    revision: (await review(id)).revision,
    decision: "escalate",
    reason: "logistics_followup",
    confirmation: "record_review_decision_no_execution",
    password: "synthetic",
    mfa_code: "",
  };
  await assert.rejects(
    decideOrderReview(container, actor, id, {
      ...command,
      revision: "0".repeat(64),
    }),
    /Reload/,
  );
  const results = await Promise.all(
    Array.from({ length: 3 }, () =>
      decideOrderReview(container, actor, id, command),
    ),
  );
  assert.equal(results.filter((r) => !r.replay).length, 1);
  assert.equal((await review(id)).state, "escalated");
  assert.ok(
    !(
      await lib("partial-dispatch").readPartialDispatches(container)
    ).orders.some((o) => o.id === orderId && o.revision),
  );
  await assert.rejects(
    decideOrderReview(container, actor, id, {
      ...command,
      reason: "provider_followup",
    }),
    /identity conflict/,
  );
  const withdraw = {
    ...command,
    command_id: "c".repeat(32),
    revision: (await review(id)).revision,
    decision: "withdraw",
    reason: "request_withdrawn",
  };
  await db.raw(
    `create function synthetic_review_crash() returns trigger language plpgsql as $$ begin raise exception 'synthetic review crash';end $$;create constraint trigger synthetic_review_crash after insert on merchant_order_review_event deferrable initially deferred for each row execute function synthetic_review_crash()`,
  );
  await assert.rejects(
    decideOrderReview(container, actor, id, withdraw),
    /synthetic review crash/,
  );
  assert.equal((await review(id)).state, "escalated");
  await db.raw(
    "drop trigger synthetic_review_crash on merchant_order_review_event;drop function synthetic_review_crash()",
  );
  await decideOrderReview(container, actor, id, withdraw);
  assert.equal((await review(id)).state, "withdrawn");
  assert.equal((await view()).lifecycle_state, "pending");
  const after = (
    await lib("partial-dispatch").readPartialDispatches(container)
  ).orders.find((o) => o.id === orderId);
  assert.ok(after.revision);
  assert.notEqual(after.revision, beforeRevision);
  await assert.rejects(
    decideOrderReview(container, actor, id, {
      ...withdraw,
      command_id: "d".repeat(32),
      revision: (await review(id)).revision,
    }),
    /reload/,
  );
  const next = await requestOrderOperation(container, actor, orderId, {
    kind: "cancel",
    command_id: "e".repeat(32),
    revision: (await view()).revision,
  });
  assert.notEqual(next.operation.id, id);
  await decideOrderReview(container, actor, next.operation.id, {
    ...withdraw,
    command_id: "f".repeat(32),
    revision: (await review(next.operation.id)).revision,
  });
  assert.equal(
    (
      await db("merchant_order_operation").where({
        order_id: orderId,
        kind: "cancel",
      })
    ).length,
    2,
  );
  assert.deepEqual(
    await db("inventory_level").select("*").orderBy("id"),
    stocks,
  );
  assert.deepEqual(
    await db("order_transaction").where({ order_id: orderId }).orderBy("id"),
    transactions,
  );
  for (const change of [
    () =>
      db("merchant_order_review_event").where({ operation_id: id }).delete(),
    () =>
      db("merchant_order_review_event")
        .where({ operation_id: id })
        .update({ decision: "withdraw" }),
    () => db.raw("truncate merchant_order_review_event"),
  ])
    await assert.rejects(change, /append-only/);
  console.log(
    "Native review decisions PASS: active cancel blocks shipping; escalation stays blocked; explicit withdrawal permits freshly revisioned shipping; same-kind new intake preserves history; concurrent replay, stale/conflicting/terminal commands and deferred crash covered; no stock or financial effects.",
  );
};

module.exports.beforeFullDispatch = async function ({ container, orderId }) {
  const assert = require("node:assert/strict"),
    { ContainerRegistrationKeys } = require("@medusajs/framework/utils"),
    db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION),
    base = process.env.CHECKOUT_MERCHANT_MODULE_ROOT,
    lib = (n) => require(base + "/lib/order-operations/" + n + ".js");
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  process.env.MERCHANT_ORDER_REVIEW_ENABLED = "true";
  // Characterize upgrading the prior blocking-only function, without rewriting order/history rows.
  const { rows } = await db.raw(
    "select pg_get_functiondef('gateway_manual_dispatch_begin()'::regprocedure) definition",
  );
  await db.raw(
    rows[0].definition.replace(
      " and merchant_order_review_active(merchant_order_operation.id)",
      "",
    ),
  );
  await db.transaction((trx) =>
    lib("review-guards").installOrderReviewGuards(trx),
  );
  const { readOrderOperations, requestOrderOperation } = lib("service"),
    actor = "user_synthetic",
    order = (await readOrderOperations(container)).orders.find(
      (o) => o.order_id === orderId,
    );
  const op = await requestOrderOperation(container, actor, orderId, {
    kind: "cancel",
    command_id: "6".repeat(32),
    revision: order.revision,
  });
  const review = (await lib("reviews").readOrderReviews(container)).orders
    .find((o) => o.id === orderId)
    .reviews.find((r) => r.id === op.operation.id);
  await lib("reviews").decideOrderReview(container, actor, review.id, {
    command_id: "7".repeat(32),
    revision: review.revision,
    decision: "withdraw",
    reason: "request_withdrawn",
    confirmation: "record_review_decision_no_execution",
    password: "synthetic",
    mfa_code: "",
  });
  assert.equal(
    (await readOrderOperations(container)).orders.find(
      (o) => o.order_id === orderId,
    ).lifecycle_state,
    "pending",
  );
  console.log(
    "Native legacy review upgrade PASS: blocking-only dispatch admission upgraded explicitly; cancel review withdrawn with immutable history; full-dispatch acceptance continues from the new revision.",
  );
};
