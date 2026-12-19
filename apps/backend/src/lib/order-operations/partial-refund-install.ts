import type { Knex } from "@medusajs/framework/mikro-orm/knex";
export async function installPartialRefundGuards(trx: Knex.Transaction) {
  if (trx?.isTransaction !== true) throw Error("Transaction required");
  await trx.raw(
    "select pg_advisory_xact_lock(76124101);lock table merchant_partial_refund_install,merchant_partial_refund,merchant_conventional_shipping in access exclusive mode",
  );
  if (await trx("merchant_partial_refund_install").first())
    throw Error("Partial refunds already installed");
  const { rows } = await trx.raw(
    "select pg_get_functiondef(to_regprocedure('merchant_assert_shipping_accounting(text)')) definition",
  );
  let sql = rows[0]?.definition || "";
  const quote =
    "if exists(select 1 from merchant_order_refund_effect where order_id=b.order_id) then";
  const summary =
    "if not exists(select 1 from merchant_order_refund where order_id=b.order_id) then";
  if (
    !sql.includes(quote) ||
    !sql.includes(summary) ||
    sql.includes("merchant_partial_refund")
  )
    throw Error("Known original shipping accounting guard required");
  sql = sql.replace(
    quote,
    "if exists(select 1 from merchant_order_refund_effect where order_id=b.order_id) or exists(select 1 from merchant_partial_refund_effect where order_id=b.order_id) then",
  );
  sql = sql.replace(
    summary,
    "perform merchant_assert_partial_refunds(b.order_id);if not exists(select 1 from merchant_partial_refund where order_id=b.order_id) and not exists(select 1 from merchant_order_refund where order_id=b.order_id) then",
  );
  await trx.raw(sql);
  for (const table of ["order_payment_collection", "merchant_payment_session"])
    await trx.raw(
      `create constraint trigger merchant_partial_refund_check after insert or update or delete on ${table} deferrable initially deferred for each row execute function merchant_partial_refund_check();create trigger merchant_partial_refund_no_truncate before truncate on ${table} for each statement execute function merchant_partial_refund_truncate()`,
    );
  await trx("merchant_partial_refund_install").insert({ version: 1 });
}
