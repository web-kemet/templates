import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { withCheckoutWriteBarrier } from "../checkout-write-barrier";
import { orderOperationsInstalled } from "./policy";
const dbFor = (scope: MedusaContainer) =>
  scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
export function refundExecutionInstalled() {
  if (
    !orderOperationsInstalled() ||
    process.env.MERCHANT_ORDER_REFUNDS_ENABLED !== "true"
  )
    throw Error("Refund execution unavailable");
}
const publicState = async (db: Knex | Knex.Transaction, id: string) => {
  const r = await db("merchant_order_refund").where({ id }).first();
  const effect = await db("merchant_order_refund_effect").where({ id }).first();
  const confirmation = await db("merchant_order_refund_confirmation")
    .where({ id })
    .first();
  const observation = await db("merchant_order_refund_observation")
    .where({ refund_id: id })
    .orderBy("id", "desc")
    .first();
  return {
    id,
    kind: r.kind,
    state: effect
      ? r.kind === "cancel"
        ? "canceled"
        : "refunded"
      : confirmation
        ? "refund_pending"
        : observation?.state === "review_required"
          ? "review_required"
          : "refund_pending",
    outcome: effect
      ? "confirmed_and_accounted"
      : confirmation
        ? "confirmed_remote_accounting_pending"
        : observation?.state === "unknown"
          ? "unknown_do_not_resubmit"
          : observation?.state || "not_confirmed",
  };
};
export async function admitOrderRefund(
  scope: MedusaContainer,
  actor: string,
  orderId: string,
  command: { kind: "refund" | "cancel"; command_id: string; revision: string },
) {
  refundExecutionInstalled();
  if (
    !/^order_[A-Za-z0-9]+$/.test(orderId) ||
    !/^user_[A-Za-z0-9]+$/.test(actor) ||
    !["refund", "cancel"].includes(command.kind) ||
    !/^[a-f0-9]{32}$/.test(command.command_id) ||
    !/^[a-f0-9]{64}$/.test(command.revision)
  )
    throw Error("Invalid refund command");
  const db = dbFor(scope);
  const link = await db("order_cart")
    .where({ order_id: orderId })
    .whereNull("deleted_at")
    .first();
  if (!link?.cart_id) throw Error("Original checkout cart required");
  const result = await withCheckoutWriteBarrier(
    scope,
    link.cart_id,
    undefined,
    async (dispatch) => {
      return db.transaction(async (trx) => {
        await trx.raw("select pg_advisory_xact_lock(76124101)");
        const a = await trx("order")
          .where({ id: orderId })
          .whereNull("deleted_at")
          .forUpdate()
          .first();
        if (!a) throw Error("Native order required");
        const previous = await trx("merchant_order_refund")
          .where({ order_id: orderId })
          .first();
        if (previous) {
          if (
            previous.command_id !== command.command_id ||
            previous.kind !== command.kind ||
            previous.revision !== command.revision
          )
            throw Error("Refund already reserved; reconcile original command");
          return { id: previous.id, replay: true };
        }
        const revision = await trx.raw(
          "select gateway_native_refund_revision(?) revision",
          [orderId],
        );
        if (revision.rows[0]?.revision !== command.revision)
          throw Error("Reload order before refund");
        const guard = await trx.raw(
          `select count(*)::integer n from pg_trigger where not tgisinternal and tgenabled='O' and tgname='gateway_refund_effect_check'`,
        );
        if (guard.rows[0].n !== 16)
          throw Error("Refund lifecycle guards unavailable");
        dispatch();
        const [row] = await trx("merchant_order_refund")
          .insert({
            id: "assigned-by-database",
            order_id: orderId,
            actor_id: actor,
            kind: command.kind,
            command_id: command.command_id,
            revision: command.revision,
            provider_id: "",
            session_id: "",
            credential_version_id: "",
            amount: 1,
            currency_code: "",
            payment_data_hash: "",
            baseline: {},
          })
          .returning("*");
        return { id: row.id, replay: false };
      });
    },
  );
  // Only a newly admitted command may enter monetary dispatch. Replay is strictly read-only.
  if (!result.replay) await executeOrderRefund(scope, result.id);
  return { ...(await publicState(db, result.id)), replay: result.replay };
}
async function originalProvider(scope: MedusaContainer, id: string) {
  const db = dbFor(scope),
    r = await db("merchant_order_refund").where({ id }).first();
  if (!r) throw Error("Refund unavailable");
  const p = await db("payment").where({ id: r.baseline.payment.id }).first();
  const pin = await db("merchant_payment_session")
    .where({
      session_id: r.session_id,
      credential_version_id: r.credential_version_id,
    })
    .first();
  const hash = await db.raw(
    "select encode(sha256(convert_to(?::jsonb::text,'UTF8')),'hex') h",
    [JSON.stringify(p.data)],
  );
  if (
    !pin ||
    p.provider_id !== r.provider_id ||
    p.payment_session_id !== r.session_id ||
    hash.rows[0].h !== r.payment_data_hash
  )
    throw Error("Pinned refund account changed");
  // Native 2.23.2 provider resolver; direct refundPayment on the module would mutate frozen accounting too early.
  const payments = scope.resolve<any>(Modules.PAYMENT);
  const provider = payments.paymentProviderService_.retrieveProvider(
    r.provider_id,
  );
  if (typeof provider.inspectOrderRefund !== "function")
    throw Error("Pinned refund inspection unsupported");
  return { r, p, provider };
}
async function recordObservation(
  db: Knex,
  id: string,
  state: string,
  reference: string = "",
) {
  await db("merchant_order_refund_observation").insert({
    refund_id: id,
    state,
    remote_reference: reference || null,
  });
  if (state === "succeeded")
    await db("merchant_order_refund_confirmation")
      .insert({ id, remote_reference: reference })
      .onConflict("id")
      .ignore();
}
async function inspect(scope: MedusaContainer, id: string) {
  const db = dbFor(scope),
    { p, provider } = await originalProvider(scope, id);
  const evidence = await provider.inspectOrderRefund({ data: p.data });
  if (
    !evidence ||
    !["none", "pending", "review_required", "succeeded"].includes(
      evidence.state,
    ) ||
    typeof evidence.reference !== "string" ||
    (evidence.state === "succeeded" &&
      !/^[A-Za-z0-9_-]{1,160}$/.test(evidence.reference))
  )
    throw Error("Invalid provider observation");
  if (evidence.state !== "none")
    await recordObservation(db, id, evidence.state, evidence.reference);
  return evidence;
}
export async function executeOrderRefund(scope: MedusaContainer, id: string) {
  refundExecutionInstalled();
  const db = dbFor(scope);
  // Commit BEFORE resolving credentials/network. Never reset or remove this marker after any failure.
  const claimed = await db.transaction(async (trx) => {
    const r = await trx("merchant_order_refund")
      .where({ id })
      .forUpdate()
      .first();
    if (!r) throw Error("Refund unavailable");
    if (await trx("merchant_order_refund_dispatch").where({ id }).first())
      return false;
    await trx("merchant_order_refund_dispatch").insert({ id });
    return true;
  });
  if (!claimed) return;
  try {
    const before = await inspect(scope, id);
    if (before.state === "none") {
      const { r, p, provider } = await originalProvider(scope, id);
      await provider.refundPayment({
        data: p.data,
        amount: r.amount,
        context: { idempotency_key: id },
      });
      const after = await inspect(scope, id);
      if (after.state === "none") await recordObservation(db, id, "unknown");
    }
  } catch {
    await recordObservation(db, id, "unknown");
  }
  if (await db("merchant_order_refund_confirmation").where({ id }).first())
    await applyOrderRefund(scope, id);
}
/** Reconciliation NEVER invokes refundPayment, even if the remote provider reports no refund. */
export async function reconcileOrderRefund(scope: MedusaContainer, id: string) {
  refundExecutionInstalled();
  if (!/^mrf_[a-f0-9]{64}$/.test(id)) throw Error("Invalid refund identity");
  const db = dbFor(scope);
  if (!(await db("merchant_order_refund_confirmation").where({ id }).first())) {
    try {
      const evidence = await inspect(scope, id);
      if (evidence.state === "none")
        await recordObservation(db, id, "review_required");
    } catch {
      await recordObservation(db, id, "unknown");
    }
  }
  if (await db("merchant_order_refund_confirmation").where({ id }).first())
    await applyOrderRefund(scope, id);
  return publicState(db, id);
}
export async function applyOrderRefund(scope: MedusaContainer, id: string) {
  const db = dbFor(scope);
  await db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='30s';select pg_advisory_xact_lock(76124101)",
    );
    await trx.raw(
      `lock table payment,payment_collection,refund,order_transaction,order_summary,order_credit_line,"order",order_fulfillment,inventory_level,reservation_item in share row exclusive mode`,
    );
    const r = await trx("merchant_order_refund")
      .where({ id })
      .forUpdate()
      .first();
    if (!r) throw Error("Refund unavailable");
    if (await trx("merchant_order_refund_effect").where({ id }).first()) return;
    await trx("merchant_order_refund_effect").insert({
      id,
      order_id: r.order_id,
      created_at: new Date(),
      transaction_id: 0,
      effect: {},
    });
    for (const [table, key] of [
      ["refund", "refund"],
      ["order_transaction", "transaction"],
      ["order_credit_line", "credit"],
    ])
      await trx.raw(
        `insert into ?? select * from jsonb_populate_record(null::??,(select effect->? from merchant_order_refund_effect where id=?))`,
        [table, table, key, id],
      );
    await trx.raw(
      `update payment_collection target set refunded_amount=expected.refunded_amount,raw_refunded_amount=expected.raw_refunded_amount from jsonb_populate_record(null::payment_collection,(select effect->'collection_after' from merchant_order_refund_effect where id=?)) expected where target.id=expected.id`,
      [id],
    );
    await trx.raw(
      `update order_summary set totals=e.effect->'summary_after' from merchant_order_refund_effect e where e.id=? and order_summary.order_id=e.order_id and version=(e.effect->'transaction'->>'version')::integer`,
      [id],
    );
    if (r.kind === "cancel") {
      await trx.raw(
        `update inventory_level target set reserved_quantity=expected.reserved_quantity,raw_reserved_quantity=expected.raw_reserved_quantity,updated_at=expected.updated_at from jsonb_populate_recordset(null::inventory_level,(select jsonb_agg(level->'after') from merchant_order_refund_effect e,jsonb_array_elements(e.effect->'levels') level where e.id=?)) expected where target.id=expected.id`,
        [id],
      );
      await trx.raw(
        `update reservation_item target set deleted_at=expected.deleted_at,updated_at=expected.updated_at from jsonb_populate_recordset(null::reservation_item,(select effect->'reservations' from merchant_order_refund_effect where id=?)) expected where target.id=expected.id`,
        [id],
      );
      await trx.raw(
        `update "order" set status='canceled',canceled_at=e.created_at from merchant_order_refund_effect e where e.id=? and "order".id=e.order_id`,
        [id],
      );
    }
  });
}
export async function readNativeRefundOrders(scope: MedusaContainer) {
  refundExecutionInstalled();
  const db = dbFor(scope);
  return db.transaction(async (trx) => {
    await trx.raw("set transaction isolation level repeatable read, read only");
    const rows = await trx("order as o")
      .join("order_payment_collection as l", "l.order_id", "o.id")
      .join(
        "payment as p",
        "p.payment_collection_id",
        "l.payment_collection_id",
      )
      .join(
        "merchant_payment_session as pin",
        "pin.session_id",
        "p.payment_session_id",
      )
      .whereNull("o.deleted_at")
      .whereNull("l.deleted_at")
      .whereNull("p.deleted_at")
      .whereNotNull("p.captured_at")
      .whereIn("p.provider_id", [
        "pp_stripe_stripe",
        "pp_iyzico_iyzico",
        "pp_moyasar_moyasar",
      ])
      .select(
        "o.id",
        "o.display_id",
        "o.currency_code",
        "o.status",
        "p.provider_id",
        "p.amount",
        "o.created_at",
      )
      .orderBy("o.created_at", "desc")
      .limit(100);
    const orders = [] as Record<string, unknown>[];
    for (const row of rows) {
      const revision = await trx.raw(
        "select gateway_native_refund_revision(?) revision",
        [row.id],
      );
      const journal = await trx("merchant_order_refund")
        .where({ order_id: row.id })
        .first();
      const shipped = await trx("order_fulfillment as l")
        .join("fulfillment as f", "f.id", "l.fulfillment_id")
        .where({ "l.order_id": row.id })
        .whereNull("l.deleted_at")
        .whereNull("f.deleted_at")
        .whereNull("f.canceled_at")
        .whereNotNull("f.shipped_at")
        .first();
      orders.push({
        ...row,
        revision: revision.rows[0].revision,
        shipped: !!shipped,
        refund: journal ? await publicState(trx, journal.id) : null,
      });
    }
    return { orders, full_refund_only: true };
  });
}
