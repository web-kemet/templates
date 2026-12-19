import type { Knex } from "@medusajs/framework/mikro-orm/knex";
export async function installRegionalPartialRefundGuards(
  trx: Knex.Transaction,
) {
  if (trx?.isTransaction !== true) throw Error("Transaction required");
  await trx.raw(
    "select pg_advisory_xact_lock(76124101);lock table merchant_regional_partial_refund_install,merchant_partial_refund,merchant_partial_refund_confirmation in access exclusive mode",
  );
  if (
    (await trx("merchant_regional_partial_refund_install").first()) ||
    !(await trx("merchant_partial_refund_install").first())
  )
    throw Error(
      "Installed original partial refund authority required; no reinstall",
    );
  const original =
    "if p->>'provider_id'<>'pp_stripe_stripe' or b.funding->'pin'->>'environment'<>'test' or exists(select 1 from merchant_order_refund where order_id=NEW.order_id) then raise exception 'Only original Stripe test payment supported';end if;";
  const confirmation = await trx.raw(
    "select pg_get_functiondef(to_regprocedure('merchant_partial_refund_confirm()')) definition",
  );
  const expected =
    "begin if NEW.remote_reference !~ '^re_[A-Za-z0-9]+$' or not exists(select 1 from merchant_partial_refund_dispatch where id=NEW.id) or not exists(select 1 from merchant_partial_refund_observation where refund_id=NEW.id and state='succeeded' and remote_reference=NEW.remote_reference) then raise exception 'Dispatched verified command receipt required';end if;return NEW;end";
  const body = confirmation.rows[0]?.definition
    ?.split("$function$")[1]
    ?.trim()
    .replace(/\s+/g, " ");
  if (body !== expected)
    throw Error("Known original command confirmation guard required");
  const { rows } = await trx.raw(
    "select pg_get_functiondef(to_regprocedure('merchant_partial_refund_begin()')) definition",
  );
  let sql = rows[0]?.definition || "";
  if (
    !sql.includes(original) ||
    sql.includes("merchant_regional_partial_refund_install")
  )
    throw Error("Known Stripe partial-refund guard required");
  sql = sql.replace(
    original,
    `if p->>'provider_id' not in ('pp_stripe_stripe','pp_iyzico_iyzico','pp_moyasar_moyasar') or b.funding->'pin'->>'environment'<>'test' or exists(select 1 from merchant_order_refund where order_id=NEW.order_id) then raise exception 'Original supported test payment required';end if;
 if p->>'provider_id'<>'pp_stripe_stripe' and (not exists(select 1 from merchant_regional_partial_refund_install where version=1) or exists(select 1 from merchant_partial_refund where order_id=NEW.order_id)) then raise exception 'Regional provider permits only one refund command per original payment';end if;
 if p->>'provider_id'='pp_iyzico_iyzico' and coalesce(b.funding->'pin'->'configuration'->>'refundIp','')='' then raise exception 'Original trusted refund IP required';end if;`,
  );
  await trx.raw(sql);
  await trx.raw(`create or replace function merchant_partial_refund_confirm() returns trigger language plpgsql as $$
 declare r merchant_partial_refund%rowtype;p jsonb;attempt jsonb;
 begin
  select * into r from merchant_partial_refund where id=NEW.id;p:=r.baseline->'funding'->'payment';
  if not exists(select 1 from merchant_partial_refund_dispatch where id=NEW.id) or not exists(select 1 from merchant_partial_refund_observation where refund_id=NEW.id and state='succeeded' and remote_reference=NEW.remote_reference) then raise exception 'Dispatched verified command receipt required';end if;
  if p->>'provider_id'='pp_stripe_stripe' then if NEW.remote_reference !~ '^re_[A-Za-z0-9]+$' then raise exception 'Exact Stripe receipt required';end if;
  elsif p->>'provider_id'='pp_moyasar_moyasar' then
   if NEW.remote_reference is distinct from 'moyrf_'||substring(r.id from 6) or not exists(select 1 from merchant_regional_partial_refund_receipt where refund_id=r.id and provider_id=p->>'provider_id' and session_id=p->>'payment_session_id' and amount_minor=trim_scale(r.amount*100)::text and currency=p->>'currency_code') then raise exception 'Durable exact Moyasar submission receipt required';end if;
  elsif p->>'provider_id'='pp_iyzico_iyzico' then
   select to_jsonb(a) into attempt from iyzico_refund_attempt a where session_id=p->>'payment_session_id' and deleted_at is null;
   if attempt is null or attempt->>'state'<>'ready' or attempt->'receipt'->>'reference' is distinct from NEW.remote_reference or attempt->'receipt'->>'amount_minor' is distinct from trim_scale(r.amount*100)::text or lower(attempt->'receipt'->>'currency') is distinct from p->>'currency_code' then raise exception 'Durable verified iyzico receipt required';end if;
  else raise exception 'Unsupported partial refund confirmation';end if;return NEW;
 end $$;`);
  await trx("merchant_regional_partial_refund_install").insert({ version: 1 });
}
