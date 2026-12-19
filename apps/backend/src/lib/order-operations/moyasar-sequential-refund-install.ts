import type { Knex } from "@medusajs/framework/mikro-orm/knex";
export async function moyasarSequentialRefundsInstalled(
  db: Knex | Knex.Transaction,
) {
  if (
    !(await db("merchant_moyasar_partial_sequence_install")
      .where({ version: 1 })
      .first())
  )
    return false;
  const { rows } = await db.raw(
    "select count(*)::integer n from pg_trigger where not tgisinternal and tgenabled='O' and tgname in ('merchant_moyasar_sequence_install_immutable','merchant_moyasar_sequence_install_truncate')",
  );
  return rows[0].n === 2;
}
export async function installMoyasarSequentialRefundGuards(
  trx: Knex.Transaction,
) {
  if (trx?.isTransaction !== true) throw Error("Transaction required");
  await trx.raw(
    "select pg_advisory_xact_lock(76124101);lock table merchant_moyasar_partial_sequence_install,merchant_partial_refund,merchant_regional_partial_refund_receipt in access exclusive mode",
  );
  if (
    (await trx("merchant_moyasar_partial_sequence_install").first()) ||
    !(await trx("merchant_regional_partial_refund_install")
      .where({ version: 1 })
      .first())
  )
    throw Error("Original regional authority required; no reinstall");
  const original =
    "if p->>'provider_id'<>'pp_stripe_stripe' and (not exists(select 1 from merchant_regional_partial_refund_install where version=1) or exists(select 1 from merchant_partial_refund where order_id=NEW.order_id)) then raise exception 'Regional provider permits only one refund command per original payment';end if;";
  const { rows } = await trx.raw(
    "select pg_get_functiondef(to_regprocedure('merchant_partial_refund_begin()')) definition",
  );
  const sql = rows[0]?.definition || "";
  if (!sql.includes(original))
    throw Error("Known original regional admission required");
  await trx.raw(
    sql.replace(
      original,
      `if p->>'provider_id'<>'pp_stripe_stripe' and not exists(select 1 from merchant_regional_partial_refund_install where version=1) then raise exception 'Original regional authority required';end if;
 if p->>'provider_id'='pp_iyzico_iyzico' and exists(select 1 from merchant_partial_refund where order_id=NEW.order_id) then raise exception 'Regional provider permits only one refund command per original payment';end if;
 if p->>'provider_id'='pp_moyasar_moyasar' and not exists(select 1 from merchant_moyasar_partial_sequence_install where version=1) then raise exception 'Moyasar sequential authority required';end if;
 if p->>'provider_id'='pp_moyasar_moyasar' and exists(select 1 from merchant_partial_refund previous where previous.order_id=NEW.order_id and not exists(select 1 from merchant_regional_partial_refund_receipt receipt where receipt.refund_id=previous.id and receipt.amount_minor=trim_scale(previous.amount*100)::text)) then raise exception 'Original Moyasar receipt chain required';end if;`,
    ),
  );
  await trx("merchant_moyasar_partial_sequence_install").insert({ version: 1 });
}
