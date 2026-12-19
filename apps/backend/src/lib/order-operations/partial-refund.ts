import { withCheckoutWriteBarrier } from "../checkout-write-barrier";
import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { orderOperationsInstalled, partialRefundCommand } from "./policy";
const dbFor = (scope: MedusaContainer) =>
  scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
function enabled() {
  if (
    !orderOperationsInstalled() ||
    process.env.MERCHANT_PARTIAL_REFUNDS_ENABLED !== "true"
  )
    throw Error("Partial refunds unavailable");
}
async function authority(db: Knex | Knex.Transaction) {
  const { rows } = await db.raw(
    "select count(*)::integer n from pg_trigger where not tgisinternal and tgenabled='O' and tgname in ('merchant_partial_refund_check','merchant_partial_refund_begin','merchant_partial_refund_confirm','merchant_partial_refund_effect_begin','merchant_partial_refund_no_truncate')",
  );
  if (
    rows[0].n !== 31 ||
    !(await db("merchant_partial_refund_install").where({ version: 1 }).first())
  )
    throw Error("Active partial refund guards required");
}
const lock = `set local lock_timeout='5s';set local statement_timeout='30s';select pg_advisory_xact_lock(76124101);lock table merchant_partial_refund,merchant_partial_refund_effect,merchant_return_event,merchant_return_restock,merchant_order_refund,merchant_partial_dispatch,payment,capture,refund,payment_collection,order_summary,order_credit_line,order_transaction,"order",order_item,order_line_item,order_payment_collection,merchant_payment_session in share row exclusive mode`;
export async function partialRefundState(scope: MedusaContainer, id: string) {
  const db = dbFor(scope),
    r = await db("merchant_partial_refund").where({ id }).first();
  if (!r) throw Error("Partial refund unavailable");
  const effect = await db("merchant_partial_refund_effect")
      .where({ id })
      .first(),
    confirmation = await db("merchant_partial_refund_confirmation")
      .where({ id })
      .first(),
    observation = await db("merchant_partial_refund_observation")
      .where({ refund_id: id })
      .orderBy("sequence", "desc")
      .first();
  return {
    id,
    order_id: r.order_id,
    inspection_id: r.inspection_id,
    amount: String(r.amount),
    shipping_amount: String(r.shipping_amount),
    currency: r.baseline.funding.payment.currency_code,
    state: effect
      ? "refunded"
      : confirmation
        ? "accounting_pending"
        : observation?.state || "reserved",
    outcome: effect
      ? "confirmed_and_accounted"
      : confirmation
        ? "confirmed_remote_accounting_pending"
        : observation?.state === "unknown"
          ? "unknown_do_not_resubmit"
          : "reserved_do_not_resubmit",
  };
}
export async function admitPartialRefund(
  scope: MedusaContainer,
  actor: string,
  orderId: string,
  raw: unknown,
) {
  enabled();
  const c = partialRefundCommand(raw);
  if (
    !/^user_[A-Za-z0-9]+$/.test(actor) ||
    !/^order_[A-Za-z0-9]+$/.test(orderId)
  )
    throw Error("Invalid partial refund identity");
  const db = dbFor(scope),
    link = await db("order_cart")
      .where({ order_id: orderId })
      .whereNull("deleted_at")
      .first();
  if (!link?.cart_id) throw Error("Original checkout cart required");
  return withCheckoutWriteBarrier(
    scope,
    link.cart_id,
    undefined,
    async (dispatch) =>
      db.transaction(async (trx) => {
        await trx.raw(lock);
        await authority(trx);
        const previous = await trx("merchant_partial_refund")
          .where({ order_id: orderId, command_id: c.command_id })
          .first();
        if (previous) {
          if (
            previous.inspection_id !== c.inspection_id ||
            previous.refund_shipping !== c.refund_shipping ||
            previous.revision !== c.revision
          )
            throw Error("Partial refund command identity conflict");
          return { id: previous.id, replay: true };
        }
        const [r] = await trx("merchant_partial_refund")
          .insert({
            id: "database-assigned",
            order_id: orderId,
            inspection_id: c.inspection_id,
            actor_id: actor,
            command_id: c.command_id,
            revision: c.revision,
            refund_shipping: c.refund_shipping,
            amount: 1,
            items: "[]",
            baseline: "{}",
            created_at: new Date(),
          })
          .returning("id");
        dispatch();
        return { id: r.id, replay: false };
      }),
  );
}
async function binding(scope: MedusaContainer, id: string) {
  const db = dbFor(scope),
    r = await db("merchant_partial_refund").where({ id }).first();
  if (!r) throw Error("Partial refund unavailable");
  // Assert original pin/payment/captures and all committed native effects before any I/O.
  await db.raw("select merchant_assert_shipping_accounting(?)", [
    (
      await db("merchant_conventional_shipping")
        .where({ order_id: r.order_id })
        .first()
    ).id,
  ]);
  await authority(db);
  const p = r.baseline.funding.payment;
  if (
    !["pp_stripe_stripe", "pp_iyzico_iyzico", "pp_moyasar_moyasar"].includes(
      p.provider_id,
    )
  )
    throw Error("Partial refund provider unsupported");
  const prior = await db("merchant_partial_refund")
    .where({ order_id: r.order_id })
    .whereNot({ id })
    .orderBy("created_at");
  const input = {
    data: p.data,
    target: { command_id: r.id, amount_minor: 0 },
    prior: prior.map((v) => ({ command_id: v.id, amount_minor: 0 })),
  };
  // SQL amounts have at most two decimals; use decimal strings rather than float multiplication.
  const minor = (v: unknown) => {
    const m = /^(0|[1-9][0-9]*)(?:\.([0-9]+))?$/.exec(String(v));
    if (!m || /[1-9]/.test((m[2] || "").slice(2)))
      throw Error("Exact reserved minor units required");
    const n =
      BigInt(m[1]) * 100n + BigInt((m[2] || "").slice(0, 2).padEnd(2, "0"));
    if (n <= 0n || n > 9007199254740991n)
      throw Error("Invalid reserved refund amount");
    return Number(n);
  };
  input.target.amount_minor = minor(r.amount);
  input.prior = prior.map((v) => ({
    command_id: v.id,
    amount_minor: minor(v.amount),
  }));
  const provider = scope
    .resolve<any>(Modules.PAYMENT)
    .paymentProviderService_.retrieveProvider(p.provider_id);
  return { r, input, provider };
}
async function inspect(scope: MedusaContainer, id: string) {
  const { input, provider } = await binding(scope, id);
  const result = await provider.inspectPartialOrderRefund(input);
  if (
    !result ||
    !["none", "pending", "review_required", "succeeded"].includes(
      result.state,
    ) ||
    typeof result.reference !== "string" ||
    (result.state === "succeeded" &&
      !/^(re_[A-Za-z0-9]+|iyzrf_[a-f0-9]{64}|moyrf_[a-f0-9]{64})$/.test(
        result.reference,
      ))
  )
    throw Error("Invalid command refund evidence");
  return result;
}
async function observation(
  scope: MedusaContainer,
  id: string,
  state: string,
  reference = "",
) {
  await dbFor(scope).transaction(async (trx) => {
    await trx("merchant_partial_refund_observation").insert({
      refund_id: id,
      state,
      remote_reference: reference,
    });
    if (state === "succeeded")
      await trx("merchant_partial_refund_confirmation")
        .insert({ id, remote_reference: reference })
        .onConflict("id")
        .ignore();
  });
}
export async function executePartialRefund(scope: MedusaContainer, id: string) {
  enabled();
  if (!/^mpfr_[a-f0-9]{64}$/.test(id)) throw Error("Invalid refund identity");
  const db = dbFor(scope);
  await authority(db);
  const claimed = await db.transaction(async (trx) => {
    await trx("merchant_partial_refund")
      .where({ id })
      .forUpdate()
      .first()
      .then((r) => {
        if (!r) throw Error("Partial refund unavailable");
      });
    if (await trx("merchant_partial_refund_dispatch").where({ id }).first())
      return false;
    await trx("merchant_partial_refund_dispatch").insert({ id });
    return true;
  });
  if (!claimed) return partialRefundState(scope, id);
  try {
    const before = await inspect(scope, id);
    if (before.state === "none") {
      const { provider, input } = await binding(scope, id);
      await provider.submitPartialOrderRefund(input);
      const after = await inspect(scope, id);
      await observation(
        scope,
        id,
        after.state === "none" ? "unknown" : after.state,
        after.reference,
      );
    } else await observation(scope, id, before.state, before.reference);
  } catch {
    await observation(scope, id, "unknown");
  }
  if (await db("merchant_partial_refund_confirmation").where({ id }).first())
    await applyPartialRefund(scope, id);
  return partialRefundState(scope, id);
}
/** Read-only provider recovery; NEVER submits/retries a monetary POST. Works after execution disable. */
export async function reconcilePartialRefund(
  scope: MedusaContainer,
  id: string,
) {
  if (!orderOperationsInstalled() || !/^mpfr_[a-f0-9]{64}$/.test(id))
    throw Error("Partial refund recovery unavailable");
  const db = dbFor(scope);
  if (!(await db("merchant_partial_refund_dispatch").where({ id }).first()))
    throw Error("Undispatched refund requires review, not automatic execution");
  if (
    !(await db("merchant_partial_refund_confirmation").where({ id }).first())
  ) {
    try {
      const result = await inspect(scope, id);
      await observation(
        scope,
        id,
        result.state === "none" ? "review_required" : result.state,
        result.reference,
      );
    } catch {
      await observation(scope, id, "unknown");
    }
  }
  if (await db("merchant_partial_refund_confirmation").where({ id }).first())
    await applyPartialRefund(scope, id);
  return partialRefundState(scope, id);
}
export async function applyPartialRefund(scope: MedusaContainer, id: string) {
  await dbFor(scope).transaction(async (trx) => {
    await trx.raw(lock);
    await authority(trx);
    if (await trx("merchant_partial_refund_effect").where({ id }).first())
      return;
    await trx("merchant_partial_refund_effect").insert({
      id,
      order_id: "database-assigned",
      effect: "{}",
      created_at: new Date(),
      transaction_id: 0,
    });
    for (const [table, key] of [
      ["refund", "refund"],
      ["order_transaction", "transaction"],
      ["order_credit_line", "credit"],
    ])
      await trx.raw(
        `insert into ?? select * from jsonb_populate_record(null::??,(select effect->? from merchant_partial_refund_effect where id=?))`,
        [table, table, key, id],
      );
    await trx.raw(
      `update payment_collection c set refunded_amount=e.refunded_amount,raw_refunded_amount=e.raw_refunded_amount from jsonb_populate_record(null::payment_collection,(select effect->'collection' from merchant_partial_refund_effect where id=?)) e where c.id=e.id`,
      [id],
    );
    await trx.raw(
      `update order_summary s set totals=e.effect->'summary' from merchant_partial_refund_effect e where e.id=? and s.order_id=e.order_id and s.version=1`,
      [id],
    );
  });
}
