import type { Knex } from "@medusajs/framework/mikro-orm/knex";
/** Upgrade only review admission checks; never financial confirmations or native snapshots. */
export async function installOrderReviewGuards(trx: Knex.Transaction) {
  if (trx?.isTransaction !== true) throw Error("Transaction required");
  await trx.raw(
    "select pg_advisory_xact_lock(76124101);lock table merchant_order_operation,merchant_order_review_event,merchant_order_review_install in access exclusive mode",
  );
  for (const [name, from] of [
    [
      "gateway_manual_dispatch_begin()",
      "exists(select 1 from merchant_order_operation where order_id=o.id and kind in ('refund','cancel'))",
    ],
    [
      "gateway_partial_snapshot(text)",
      "exists(select 1 from merchant_order_operation where order_id=target and kind in ('refund','cancel'))",
    ],
  ] as const) {
    const { rows } = await trx.raw(
      "select pg_get_functiondef(to_regprocedure(?)) definition",
      [name],
    );
    let sql: string = rows[0]?.definition || "";
    if (!sql) {
      if (name.startsWith("gateway_partial")) continue;
      throw Error("Manual dispatch guards required");
    }
    const to =
      from.slice(0, -1) +
      " and merchant_order_review_active(merchant_order_operation.id))";
    if (sql.includes(from)) sql = sql.replace(from, to);
    else if (!sql.includes(to)) throw Error("Unknown dispatch review guard");
    if (
      name.startsWith("gateway_partial") &&
      !sql.includes("'review_decisions'")
    ) {
      const before =
        "'reviews',(select coalesce(jsonb_agg(to_jsonb(r) order by id),'[]'::jsonb) from merchant_order_operation r where order_id=target)";
      if (!sql.includes(before))
        throw Error("Unknown selected shipment revision");
      sql = sql.replace(
        before,
        "'review_decisions',(select coalesce(jsonb_agg(to_jsonb(e) order by sequence),'[]'::jsonb) from merchant_order_review_event e join merchant_order_operation op on op.id=e.operation_id where op.order_id=target)," +
          before,
      );
    }
    await trx.raw(sql);
  }
  await trx("merchant_order_review_install")
    .insert({ version: 1 })
    .onConflict("version")
    .ignore();
}
