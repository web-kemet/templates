import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { initialFreezeTables } from "./native-freeze";

/** Explicit post-native-schema initial paid transition; no fulfillment/refund exemption. */
export async function installNativeAccountingGuards(trx: Knex.Transaction) {
  if (trx?.isTransaction !== true)
    throw Error("Accounting guards require transaction");
  await trx.raw(
    `lock table gateway_order_admission,gateway_admission_accounting,${initialFreezeTables.map((t) => `"${t}"`).join(",")},order_payment_collection,order_transaction,order_summary in access exclusive mode`,
  );
  if (await trx("gateway_order_admission").first())
    throw Error("Install accounting guards before admissions");
  await trx.raw(`
  create function gateway_accounted_summary(initial jsonb, amount numeric) returns jsonb language sql immutable as $$
    select initial || jsonb_build_object('paid_total',amount,'transaction_total',amount,'pending_difference',0,
      'raw_paid_total',jsonb_build_object('value',trim_scale(amount)::text,'precision',20),
      'raw_transaction_total',jsonb_build_object('value',trim_scale(amount)::text,'precision',20),
      'raw_pending_difference',jsonb_build_object('value','0','precision',20)) $$;

  create function gateway_accounting_begin() returns trigger language plpgsql as $$
  declare j gateway_order_admission%rowtype; b gateway_admission_order%rowtype; g jsonb; pc jsonb; s jsonb; total numeric;
  begin
    if current_setting('transaction_isolation')<>'read committed' then raise exception 'Admission accounting isolation unsupported'; end if;
    perform pg_advisory_xact_lock(76124101);
    select * into j from gateway_order_admission where id=NEW.admission_id for update;
    select * into b from gateway_admission_order where admission_id=j.id;
    if j.id is null or b.order_id is null or NEW.order_id<>b.order_id
      or not exists(select 1 from gateway_checkout_preparation where admission_id=j.id and state='prepared')
      or not exists(select 1 from gateway_checkout_stage_event where admission_id=j.id and order_id=b.order_id)
      or exists(select 1 from gateway_completion where cart_id=j.cart_id)
      then raise exception 'Prepared admission accounting unavailable'; end if;
    g:=gateway_native_freeze_graph(j.cart_id);
    if not exists(select 1 from gateway_admission_freeze where admission_id=j.id and native_evidence=gateway_native_freeze_projection(j.cart_id))
      or g->'header'->>'completed_at' is not null
      or jsonb_array_length(g->'payment_collections')<>1 or jsonb_array_length(g->'payment_sessions')<>1
      or g->'payments'<>'[]'::jsonb or g->'captures'<>'[]'::jsonb or g->'refunds'<>'[]'::jsonb
      then raise exception 'Initial admission accounting graph changed'; end if;
    pc:=g->'payment_collections'->0; s:=g->'payment_sessions'->0;total:=(j.quote->'totals'->>'total')::numeric;
    if total<=0 or s->>'id'<>j.session_id or s->>'status'<>'pending' or s->>'authorized_at' is not null
      or pc->>'status'<>'not_paid' or pc->>'completed_at' is not null
      or (pc->>'amount')::numeric<>total or (s->>'amount')::numeric<>total
      or coalesce((pc->>'authorized_amount')::numeric,0)<>0 or coalesce((pc->>'captured_amount')::numeric,0)<>0 or coalesce((pc->>'refunded_amount')::numeric,0)<>0
      or exists(select 1 from order_transaction where order_id=b.order_id)
      or exists(select 1 from order_payment_collection where order_id=b.order_id or payment_collection_id=pc->>'id')
      or (select count(*) from order_summary where order_id=b.order_id)<>1
      then raise exception 'Initial admission accounting obligation changed'; end if;
    select totals into NEW.initial_summary from order_summary where order_id=b.order_id and deleted_at is null and version=1;
    if NEW.initial_summary is null or coalesce((NEW.initial_summary->>'paid_total')::numeric,-1)<>0
      or coalesce((NEW.initial_summary->>'refunded_total')::numeric,-1)<>0 or coalesce((NEW.initial_summary->>'transaction_total')::numeric,-1)<>0
      or coalesce((NEW.initial_summary->>'pending_difference')::numeric,-1)<>total
      then raise exception 'Initial admission order accounting changed'; end if;
    NEW.initial_collection:=gateway_oq_pick(pc,array['status','completed_at','authorized_amount','raw_authorized_amount','captured_amount','raw_captured_amount']);
    NEW.completed_at:=clock_timestamp();
    NEW.payment_id:='pay_'||substring(j.id from 5);NEW.capture_id:='capt_'||substring(j.id from 5);NEW.transaction_id:='ordtrx_'||substring(j.id from 5);
    return NEW;
  end $$;
  create trigger gateway_accounting_begin before insert on gateway_admission_accounting for each row execute function gateway_accounting_begin();

  create function gateway_assert_admission_accounting(target text) returns void language plpgsql as $$
  declare a gateway_admission_accounting%rowtype;j gateway_order_admission%rowtype;g jsonb; restored jsonb;pc jsonb;s jsonb;total numeric;raw jsonb;expected jsonb;summary jsonb;
  begin
    select * into a from gateway_admission_accounting where admission_id=target;
    select * into j from gateway_order_admission where id=target;
    if a.admission_id is null or j.id is null then raise exception 'Admission accounting unavailable'; end if;
    g:=gateway_native_freeze_graph(j.cart_id);pc:=g->'payment_collections'->0;s:=g->'payment_sessions'->0;total:=(j.quote->'totals'->>'total')::numeric;
    raw:=jsonb_build_object('value',trim_scale(total)::text,'precision',20);
    if g is null or g->'header'->'completed_at' is distinct from to_jsonb(a.completed_at)
      or jsonb_array_length(g->'payment_collections')<>1 or jsonb_array_length(g->'payment_sessions')<>1
      or s->>'id'<>j.session_id or s->>'status'<>'authorized' or s->'authorized_at' is distinct from to_jsonb(a.completed_at)
      or pc->>'status'<>'completed' or pc->'completed_at' is distinct from to_jsonb(a.completed_at)
      or (pc->>'authorized_amount')::numeric is distinct from total or (pc->>'captured_amount')::numeric is distinct from total
      or pc->'raw_authorized_amount' is distinct from raw or pc->'raw_captured_amount' is distinct from raw
      then raise exception 'Admission paid graph changed'; end if;
    expected:=to_jsonb(jsonb_populate_record(null::payment,jsonb_build_object('id',a.payment_id,'amount',total,'raw_amount',raw,
      'currency_code',s->>'currency_code','provider_id',s->>'provider_id','data',s->'data','metadata',jsonb_build_object('gateway_admission_id',j.id),
      'payment_collection_id',pc->>'id','payment_session_id',j.session_id,'captured_at',a.completed_at,'created_at',a.completed_at,'updated_at',a.completed_at)));
    if g->'payments' is distinct from jsonb_build_array(expected) then raise exception 'Admission native payment changed'; end if;
    expected:=to_jsonb(jsonb_populate_record(null::capture,jsonb_build_object('id',a.capture_id,'amount',total,'raw_amount',raw,'payment_id',a.payment_id,
      'metadata',jsonb_build_object('gateway_admission_id',j.id),'created_at',a.completed_at,'updated_at',a.completed_at)));
    if g->'captures' is distinct from jsonb_build_array(expected) then raise exception 'Admission native capture changed'; end if;
    -- Reconstruct the original graph by reversing ONLY the explicitly authorized fields.
    -- All customer/cart/tax/session/provider data and all other columns must still hash-match.
    restored:=jsonb_set(g,'{header,completed_at}','null'::jsonb);
    restored:=jsonb_set(restored,'{payment_collections}',jsonb_build_array(pc || a.initial_collection));
    restored:=jsonb_set(restored,'{payment_sessions}',jsonb_build_array(s || jsonb_build_object('status','pending','authorized_at',null)));
    restored:=restored || jsonb_build_object('payments','[]'::jsonb,'captures','[]'::jsonb);
    if not exists(select 1 from gateway_admission_freeze where admission_id=j.id and native_evidence=jsonb_build_object('schema','native-freeze-sha256-v1','sha256',encode(sha256(convert_to(restored::text,'UTF8')),'hex')))
      then raise exception 'Admission accounting changed frozen content'; end if;
    expected:=to_jsonb(jsonb_populate_record(null::order_transaction,jsonb_build_object('id',a.transaction_id,'order_id',a.order_id,'version',1,'amount',total,'raw_amount',raw,
      'currency_code',j.quote->'header'->>'currency_code','reference','capture','reference_id',a.capture_id,'created_at',a.completed_at,'updated_at',a.completed_at)));
    if (select jsonb_agg(to_jsonb(t)) from order_transaction t where t.order_id=a.order_id) is distinct from jsonb_build_array(expected)
      then raise exception 'Admission order transaction changed'; end if;
    if (select count(*) from order_payment_collection l where l.order_id=a.order_id or l.payment_collection_id=pc->>'id')<>1
      or not exists(select 1 from order_payment_collection where id='ordpay_'||substring(j.id from 5) and order_id=a.order_id and payment_collection_id=pc->>'id' and deleted_at is null)
      then raise exception 'Admission order payment link changed'; end if;
    select totals into summary from order_summary where order_id=a.order_id and version=1 and deleted_at is null;
    if (select count(*) from order_summary where order_id=a.order_id)<>1 or summary is distinct from gateway_accounted_summary(a.initial_summary,total)
      then raise exception 'Admission order accounting summary changed'; end if;
    if not exists(select 1 from gateway_admission_paid_event where admission_id=j.id and type='gateway.order.paid.v1')
      then raise exception 'Admission paid stage fact missing'; end if;
  end $$;

  create or replace function gateway_native_freeze_check() returns trigger language plpgsql as $$
  declare frozen gateway_admission_freeze%rowtype;
  begin
    if current_setting('transaction_isolation')<>'read committed' then raise exception 'Native freeze isolation unsupported'; end if;
    perform pg_advisory_xact_lock(76124101);
    for frozen in select * from gateway_admission_freeze order by cart_id for update loop
      if exists(select 1 from gateway_admission_accounting where admission_id=frozen.admission_id) then
        perform gateway_assert_admission_accounting(frozen.admission_id);
      elsif frozen.native_evidence is distinct from gateway_native_freeze_projection(frozen.cart_id) then raise exception 'Durable native admission freeze changed'; end if;
      if exists(select 1 from cart_payment_collection own_link join cart_payment_collection other_link on other_link.payment_collection_id=own_link.payment_collection_id where own_link.cart_id=frozen.cart_id and other_link.cart_id<>frozen.cart_id) then raise exception 'Durable native admission collection shared'; end if;
    end loop;return null;
  end $$;
  create function gateway_accounting_deferred_check() returns trigger language plpgsql as $$
  declare a gateway_admission_accounting%rowtype;
  begin
    if current_setting('transaction_isolation')<>'read committed' then raise exception 'Admission accounting isolation unsupported'; end if;
    perform pg_advisory_xact_lock(76124101);
    for a in select * from gateway_admission_accounting order by admission_id loop perform gateway_assert_admission_accounting(a.admission_id);end loop;
    return null;
  end $$;
  create function gateway_accounting_native_no_truncate() returns trigger language plpgsql as $$ begin if exists(select 1 from gateway_admission_accounting) then raise exception 'Admission accounting prevents truncate'; end if;return null;end $$;
  `);
  for (const table of [
    "gateway_admission_accounting",
    "gateway_admission_paid_event",
    "order_transaction",
    "order_payment_collection",
    "order_summary",
  ]) {
    await trx.raw(
      `create constraint trigger gateway_accounting_deferred_check after insert or update or delete on "${table}" deferrable initially deferred for each row execute function gateway_accounting_deferred_check();`,
    );
  }
  for (const table of [
    "order_transaction",
    "order_payment_collection",
    "order_summary",
  ]) {
    await trx.raw(
      `create trigger gateway_accounting_no_truncate before truncate on "${table}" for each statement execute function gateway_accounting_native_no_truncate();`,
    );
  }
}
