import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Stripe test-only inspected-unit refunds. Unknown outcomes retain permanent reservation. */
export class Migration20261219260100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
 create table merchant_partial_refund_install(version integer primary key check(version=1));
 create table merchant_partial_refund(id text primary key,order_id text not null references "order"(id),inspection_id text not null unique references merchant_return_event(id),actor_id text not null,command_id text not null,revision text not null,amount numeric not null check(amount>0),items jsonb not null,baseline jsonb not null,created_at timestamptz not null,unique(order_id,command_id));
 create table merchant_partial_refund_dispatch(id text primary key references merchant_partial_refund(id),created_at timestamptz not null default clock_timestamp());
 create table merchant_partial_refund_observation(sequence bigint generated always as identity primary key,refund_id text not null references merchant_partial_refund(id),state text not null check(state in ('unknown','pending','review_required','succeeded')),remote_reference text not null default '',created_at timestamptz not null default clock_timestamp());
 create table merchant_partial_refund_confirmation(id text primary key references merchant_partial_refund(id),remote_reference text not null unique,created_at timestamptz not null default clock_timestamp());
 create table merchant_partial_refund_effect(id text primary key references merchant_partial_refund_confirmation(id),order_id text not null references "order"(id),effect jsonb not null,created_at timestamptz not null,transaction_id bigint not null);
 create function merchant_partial_refund_revision(target text) returns text language sql stable as $$select encode(sha256(convert_to(jsonb_build_object('return',merchant_return_revision(target),'commands',(select jsonb_agg(to_jsonb(r) order by id) from merchant_partial_refund r where order_id=target),'effects',(select jsonb_agg(to_jsonb(e) order by id) from merchant_partial_refund_effect e where order_id=target))::text,'UTF8')),'hex')$$;
 create function merchant_partial_refund_begin() returns trigger language plpgsql as $$
 declare b merchant_conventional_shipping%rowtype;i merchant_return_event%rowtype;p jsonb;total numeric;used numeric;v jsonb;
 begin
  perform pg_advisory_xact_lock(76124101);
  if not exists(select 1 from merchant_partial_refund_install where version=1) or current_setting('transaction_isolation')<>'read committed' or NEW.actor_id !~ '^user_[A-Za-z0-9]+$' or NEW.command_id !~ '^[a-f0-9]{32}$' then raise exception 'Partial refund authority unavailable';end if;
  select * into b from merchant_conventional_shipping where order_id=NEW.order_id;
  select * into i from merchant_return_event where id=NEW.inspection_id and order_id=NEW.order_id and action='inspect';
  if b.id is null or i.id is null or NEW.revision is distinct from merchant_partial_refund_revision(NEW.order_id) then raise exception 'Reload inspected original payment';end if;
  perform merchant_assert_shipping_accounting(b.id);
  p:=b.funding->'payment';
  if p->>'provider_id'<>'pp_stripe_stripe' or b.funding->'pin'->>'environment'<>'test' or exists(select 1 from merchant_order_refund where order_id=NEW.order_id) then raise exception 'Only original Stripe test payment supported';end if;
  if exists(select 1 from merchant_partial_refund r where r.order_id=NEW.order_id and not exists(select 1 from merchant_partial_refund_effect e where e.id=r.id)) or (select count(*) from merchant_partial_refund where order_id=NEW.order_id)>=99 then raise exception 'Unresolved refund retains reserved capacity';end if;
  if not exists(select 1 from merchant_partial_refund where order_id=NEW.order_id) then
    if not exists(select 1 from payment_collection c where c.id=p->>'payment_collection_id' and c.deleted_at is null and c.status='completed' and c.currency_code=p->>'currency_code' and c.amount=(p->>'amount')::numeric and c.captured_amount=c.amount and c.authorized_amount=c.amount and coalesce(c.refunded_amount,0)=0 and (c.raw_amount->>'value')::numeric=c.amount and (c.raw_captured_amount->>'value')::numeric=c.amount and (c.raw_authorized_amount->>'value')::numeric=c.amount) then raise exception 'Original captured collection required';end if;
    if (select count(*) from order_transaction where order_id=NEW.order_id)<>(select count(*) from capture where payment_id=p->>'id') or exists(select 1 from capture c where c.payment_id=p->>'id' and (c.deleted_at is not null or c.amount<=0 or (c.raw_amount->>'value')::numeric is distinct from c.amount or (select count(*) from order_transaction t where t.order_id=NEW.order_id and t.reference='capture' and t.reference_id=c.id and t.amount=c.amount and (t.raw_amount->>'value')::numeric=c.amount and t.currency_code=p->>'currency_code' and t.version=1 and t.deleted_at is null)<>1)) then raise exception 'Original capture accounting required';end if;
  end if;
  if not exists(select 1 from "order" where id=NEW.order_id and status='pending' and version=1 and deleted_at is null) then raise exception 'Original order required';end if;
  if exists(select 1 from order_item where order_id=NEW.order_id and (deleted_at is not null or version<>1 or shipped_quantity<>quantity or fulfilled_quantity<>quantity)) then raise exception 'Fully shipped original order required';end if;
  v:=b.funding->'quote';
  if jsonb_array_length(v->'credit_lines')<>0 or exists(select 1 from jsonb_array_elements(v->'items') x where jsonb_array_length(x->'tax_lines')<>0 or jsonb_array_length(x->'adjustments')<>0) or exists(select 1 from jsonb_array_elements(v->'shipping_methods') x where jsonb_array_length(x->'tax_lines')<>0 or jsonb_array_length(x->'adjustments')<>0) then raise exception 'Tax/discount allocation unsupported';end if;
  select sum(li.unit_price*oi.quantity) into total from order_item oi join order_line_item li on li.id=oi.item_id where oi.order_id=NEW.order_id;
  if total+coalesce((select sum((x->>'amount')::numeric) from jsonb_array_elements(v->'shipping_methods') x),0)<>(p->>'amount')::numeric or (v->'totals'->>'total')::numeric<>(p->>'amount')::numeric then raise exception 'Exact original captured allocation required';end if;
  if exists(select 1 from jsonb_array_elements(i.items) x left join order_item oi on oi.order_id=NEW.order_id and oi.item_id=x->>'line_item_id' left join order_line_item li on li.id=oi.item_id where oi.id is null or oi.deleted_at is not null or li.deleted_at is not null or li.unit_price<=0 or li.unit_price*100<>trunc(li.unit_price*100) or (li.raw_unit_price->>'value')::numeric is distinct from li.unit_price or (oi.raw_quantity->>'value')::numeric is distinct from oi.quantity) then raise exception 'Exact original line amount required';end if;
  select sum((x->>'quantity')::numeric*li.unit_price),jsonb_agg(jsonb_build_object('line_item_id',x->>'line_item_id','quantity',(x->>'quantity')::numeric,'amount_minor',trim_scale((x->>'quantity')::numeric*li.unit_price*100)::text) order by x->>'line_item_id') into NEW.amount,NEW.items from jsonb_array_elements(i.items) x join order_line_item li on li.id=x->>'line_item_id';
  select coalesce(sum(amount),0) into used from merchant_partial_refund where order_id=NEW.order_id;
  if NEW.amount<=0 or NEW.amount*100>9007199254740991 or NEW.amount+used>(p->>'amount')::numeric then raise exception 'Partial refund exceeds capture';end if;
  NEW.baseline:=jsonb_build_object('funding',b.funding,'collection',(select to_jsonb(c) from payment_collection c where id=p->>'payment_collection_id'),'order',(select to_jsonb(o) from "order" o where id=NEW.order_id),'items',(select jsonb_agg(to_jsonb(oi) order by id) from order_item oi where order_id=NEW.order_id),'transactions',(select jsonb_agg(to_jsonb(t) order by id) from order_transaction t where order_id=NEW.order_id and reference<>'refund'));
  NEW.id:='mpfr_'||encode(sha256(convert_to(NEW.order_id||':'||NEW.command_id,'UTF8')),'hex');NEW.created_at:=clock_timestamp();return NEW;
 end $$;
 create trigger merchant_partial_refund_begin before insert on merchant_partial_refund for each row execute function merchant_partial_refund_begin();
 create function merchant_partial_refund_confirm() returns trigger language plpgsql as $$begin
  if NEW.remote_reference !~ '^re_[A-Za-z0-9]+$' or not exists(select 1 from merchant_partial_refund_dispatch where id=NEW.id) or not exists(select 1 from merchant_partial_refund_observation where refund_id=NEW.id and state='succeeded' and remote_reference=NEW.remote_reference) then raise exception 'Dispatched verified command receipt required';end if;return NEW;end $$;
 create trigger merchant_partial_refund_confirm before insert on merchant_partial_refund_confirmation for each row execute function merchant_partial_refund_confirm();
 create function merchant_partial_refund_effect_begin() returns trigger language plpgsql as $$
 declare r merchant_partial_refund%rowtype;t timestamptz;raw jsonb;cumulative numeric;summary jsonb;remaining numeric;
 begin
  perform pg_advisory_xact_lock(76124101);select * into r from merchant_partial_refund where id=NEW.id;
  if r.id is null or not exists(select 1 from merchant_partial_refund_confirmation where id=r.id) then raise exception 'Confirmed partial refund required';end if;
  select coalesce(sum(c.amount),0)+r.amount into cumulative from merchant_partial_refund c join merchant_partial_refund_effect e on e.id=c.id where c.order_id=r.order_id;
  remaining:=(r.baseline->'funding'->'payment'->>'amount')::numeric-cumulative;
  if remaining<0 then raise exception 'Partial refund accounting overflow';end if;
  t:=clock_timestamp();raw:=jsonb_build_object('value',trim_scale(r.amount)::text,'precision',20);
  summary:=r.baseline->'funding'->'summary'||jsonb_build_object('refunded_total',cumulative,'raw_refunded_total',jsonb_build_object('value',trim_scale(cumulative)::text,'precision',20),'transaction_total',remaining,'raw_transaction_total',jsonb_build_object('value',trim_scale(remaining)::text,'precision',20),'current_order_total',remaining,'raw_current_order_total',jsonb_build_object('value',trim_scale(remaining)::text,'precision',20),'accounting_total',remaining,'raw_accounting_total',jsonb_build_object('value',trim_scale(remaining)::text,'precision',20),'credit_line_total',cumulative,'raw_credit_line_total',jsonb_build_object('value',trim_scale(cumulative)::text,'precision',20));
  NEW.order_id:=r.order_id;NEW.created_at:=t;NEW.transaction_id:=txid_current();
  NEW.effect:=jsonb_build_object('refund',to_jsonb(jsonb_populate_record(null::refund,jsonb_build_object('id','ref_'||r.id,'payment_id',r.baseline->'funding'->'payment'->>'id','amount',r.amount,'raw_amount',raw,'status','succeeded','idempotency_key',r.id,'created_by',r.actor_id,'metadata',jsonb_build_object('merchant_partial_refund_id',r.id),'created_at',t,'updated_at',t))),
  'transaction',to_jsonb(jsonb_populate_record(null::order_transaction,jsonb_build_object('id','ordtrx_'||r.id,'order_id',r.order_id,'version',1,'amount',-r.amount,'raw_amount',jsonb_build_object('value',trim_scale(-r.amount)::text,'precision',20),'currency_code',r.baseline->'funding'->'payment'->>'currency_code','reference','refund','reference_id','ref_'||r.id,'created_at',t,'updated_at',t))),
  'credit',to_jsonb(jsonb_populate_record(null::order_credit_line,jsonb_build_object('id','ordcl_'||r.id,'order_id',r.order_id,'version',1,'amount',r.amount,'raw_amount',raw,'reference','refund','reference_id','ref_'||r.id,'metadata',jsonb_build_object('merchant_partial_refund_id',r.id),'created_at',t,'updated_at',t))),
  'summary',summary,'collection',r.baseline->'collection'||jsonb_build_object('refunded_amount',cumulative,'raw_refunded_amount',jsonb_build_object('value',trim_scale(cumulative)::text,'precision',20)));return NEW;
 end $$;
 create trigger merchant_partial_refund_effect_begin before insert on merchant_partial_refund_effect for each row execute function merchant_partial_refund_effect_begin();
 create function merchant_assert_partial_refunds(target text) returns void language plpgsql as $$
 declare r merchant_partial_refund%rowtype;latest merchant_partial_refund_effect%rowtype;v jsonb;expected jsonb;b jsonb;
 begin
  select * into r from merchant_partial_refund where order_id=target order by created_at,id limit 1;if r.id is null then return;end if;b:=r.baseline;
  if exists(select 1 from merchant_order_refund where order_id=target) then raise exception 'Full and partial refunds cannot mix';end if;
  if (select to_jsonb(o) from "order" o where id=target) is distinct from b->'order' or (select jsonb_agg(to_jsonb(oi) order by id) from order_item oi where order_id=target) is distinct from b->'items' then raise exception 'Partial refund physical order changed';end if;
  select * into latest from merchant_partial_refund_effect where order_id=target order by created_at desc,id desc limit 1;
  expected:=case when latest.id is null then b->'funding'->'summary' else latest.effect->'summary' end;
  if (select totals from order_summary where order_id=target and version=1 and deleted_at is null) is distinct from expected or (select count(*) from order_summary where order_id=target)<>1 then raise exception 'Partial refund summary changed';end if;
  expected:=case when latest.id is null then b->'collection' else latest.effect->'collection' end;
  if (select to_jsonb(c) from payment_collection c where id=b->'collection'->>'id') is distinct from expected then raise exception 'Partial refund collection changed';end if;
  if (select jsonb_agg(to_jsonb(t) order by id) from order_transaction t where order_id=target and reference<>'refund') is distinct from b->'transactions' then raise exception 'Partial refund original transactions changed';end if;
  if (select count(*) from refund where payment_id=b->'funding'->'payment'->>'id')<>(select count(*) from merchant_partial_refund_effect where order_id=target) or (select count(*) from order_credit_line where order_id=target)<>(select count(*) from merchant_partial_refund_effect where order_id=target) or (select count(*) from order_transaction where order_id=target and reference='refund')<>(select count(*) from merchant_partial_refund_effect where order_id=target) then raise exception 'Partial refund accounting graph changed';end if;
  for latest in select * from merchant_partial_refund_effect where order_id=target loop
   if (select to_jsonb(x) from refund x where id=latest.effect->'refund'->>'id') is distinct from latest.effect->'refund' or (select to_jsonb(x) from order_transaction x where id=latest.effect->'transaction'->>'id') is distinct from latest.effect->'transaction' or (select to_jsonb(x) from order_credit_line x where id=latest.effect->'credit'->>'id') is distinct from latest.effect->'credit' then raise exception 'Partial refund native effect missing or changed';end if;
  end loop;
 end $$;
 create function merchant_partial_refund_check() returns trigger language plpgsql as $$declare target text;begin
  for target in select distinct order_id from merchant_partial_refund loop perform merchant_assert_partial_refunds(target);perform merchant_assert_shipping_accounting((select id from merchant_conventional_shipping where order_id=target));end loop;return null;end $$;
 create function merchant_partial_refund_truncate() returns trigger language plpgsql as $$begin if exists(select 1 from merchant_partial_refund) then raise exception 'Partial refund history prevents truncate';end if;return null;end $$;
 create function merchant_partial_refund_exclusion() returns trigger language plpgsql as $$begin perform pg_advisory_xact_lock(76124101);if exists(select 1 from merchant_partial_refund where order_id=NEW.order_id) then raise exception 'Partial refund history requires dedicated reconciliation';end if;return NEW;end $$;
 `);
    for (const table of [
      "merchant_partial_refund_install",
      "merchant_partial_refund",
      "merchant_partial_refund_dispatch",
      "merchant_partial_refund_observation",
      "merchant_partial_refund_confirmation",
      "merchant_partial_refund_effect",
    ])
      this.addSql(
        `create trigger ${table}_immutable before update or delete on ${table} for each row execute function merchant_order_operation_guard();create trigger ${table}_truncate before truncate on ${table} for each statement execute function merchant_order_operation_guard();`,
      );
    for (const table of [
      "merchant_partial_refund",
      "merchant_partial_refund_effect",
      "payment",
      "capture",
      "refund",
      "payment_collection",
      "order_summary",
      "order_credit_line",
      "order_transaction",
      "order",
      "order_item",
      "order_line_item",
    ])
      this.addSql(
        `create constraint trigger merchant_partial_refund_check after insert or update or delete on "${table}" deferrable initially deferred for each row execute function merchant_partial_refund_check();create trigger merchant_partial_refund_no_truncate before truncate on "${table}" for each statement execute function merchant_partial_refund_truncate();`,
      );
    for (const table of [
      "merchant_order_refund",
      "merchant_partial_dispatch",
      "merchant_order_delivery",
    ])
      this.addSql(
        `create trigger merchant_partial_refund_exclusion before insert on ${table} for each row execute function merchant_partial_refund_exclusion();`,
      );
  }
  override async down(): Promise<void> {
    throw Error(
      "Partial refund installation requires reviewed manual rollback; never discard financial evidence",
    );
  }
}
