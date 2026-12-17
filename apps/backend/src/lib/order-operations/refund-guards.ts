import type { Knex } from "@medusajs/framework/mikro-orm/knex";
/** Native conventional merchant full refunds; crypto admission freezes are NOT changed. */
export async function installRefundGuards(trx: Knex.Transaction) {
  if (trx?.isTransaction !== true)
    throw Error("Refund guard installation requires transaction");
  await trx.raw(`select pg_advisory_xact_lock(76124101);lock table merchant_order_refund,merchant_order_refund_effect,
    payment,payment_collection,refund,order_transaction,order_summary,order_credit_line,"order",order_item,order_fulfillment,inventory_level,reservation_item in access exclusive mode`);
  if (await trx("merchant_order_refund").first())
    throw Error("Refund guards require no refund history");
  await trx.raw(`
    create function gateway_native_refund_revision(target text) returns text language sql as $$
      select encode(sha256(convert_to(jsonb_build_object('order',to_jsonb(o),'payments',(select jsonb_agg(to_jsonb(p) order by p.id) from payment p join order_payment_collection l on l.payment_collection_id=p.payment_collection_id where l.order_id=o.id and l.deleted_at is null),'summary',(select jsonb_agg(to_jsonb(s) order by id) from order_summary s where order_id=o.id),'quote',gateway_oq_order(o.id),'fulfillments',coalesce((select jsonb_agg(to_jsonb(f) order by id) from order_fulfillment f where order_id=o.id),'[]'::jsonb))::text,'UTF8')),'hex') from "order" o where id=target and deleted_at is null $$;
    create function gateway_order_refund_begin() returns trigger language plpgsql as $$
    declare p payment%rowtype;pin merchant_payment_session%rowtype;g text;o "order"%rowtype;s jsonb;
    begin
      perform pg_advisory_xact_lock(76124101);
      select * into o from "order" where id=NEW.order_id and deleted_at is null for update;
      if o.id is null or o.status<>'pending' or o.version<>1 or exists(select 1 from gateway_admission_order where order_id=o.id) then raise exception 'Conventional native order required';end if;
      if NEW.actor_id !~ '^user_[A-Za-z0-9]+$' or NEW.command_id !~ '^[a-f0-9]{32}$' or NEW.revision !~ '^[a-f0-9]{64}$' then raise exception 'Refund identity invalid';end if;
      if (select count(*) from order_payment_collection where order_id=o.id and deleted_at is null)<>1 then raise exception 'Single payment collection required';end if;
      select pay.* into p from payment pay join order_payment_collection link on link.payment_collection_id=pay.payment_collection_id where link.order_id=o.id and link.deleted_at is null and pay.deleted_at is null;
      if p.id is null or p.captured_at is null or p.canceled_at is not null or p.currency_code<>o.currency_code
        or (select count(*) from payment where payment_collection_id=p.payment_collection_id)<>1
        or exists(select 1 from refund where payment_id=p.id)
        or (select coalesce(sum(amount),0) from capture where payment_id=p.id and deleted_at is null)<>p.amount
        then raise exception 'One fully captured unrefunded payment required';end if;
      g:=case p.provider_id when 'pp_stripe_stripe' then 'stripe' when 'pp_iyzico_iyzico' then 'iyzico' when 'pp_moyasar_moyasar' then 'moyasar' else null end;
      select * into pin from merchant_payment_session where session_id=p.payment_session_id and gateway=g and environment='test';
      if pin.session_id is null or p.data->>'merchant_session_id' is distinct from p.payment_session_id or p.currency_code not in ('usd','eur','sar','try','gbp') or pin.amount_minor::numeric<>p.amount*100 or lower(pin.currency)<>p.currency_code then raise exception 'Original merchant payment binding required';end if;
      select totals into s from order_summary where order_id=o.id and version=o.version and deleted_at is null;
      if (select count(*) from order_summary where order_id=o.id)<>1 or (s->>'paid_total')::numeric is distinct from p.amount or (s->>'transaction_total')::numeric is distinct from p.amount or (s->>'pending_difference')::numeric is distinct from 0 or (s->>'refunded_total')::numeric is distinct from 0 or (s->>'current_order_total')::numeric is distinct from p.amount or exists(select 1 from order_credit_line where order_id=o.id) then raise exception 'Full original accounting required';end if;
      if exists(select 1 from order_item where order_id=o.id and (deleted_at is not null or return_requested_quantity<>0 or return_received_quantity<>0 or return_dismissed_quantity<>0 or written_off_quantity<>0)) then raise exception 'Returns or edits require separate review';end if;
      if NEW.kind='refund' and exists(select 1 from order_item where order_id=o.id and shipped_quantity<>quantity) then raise exception 'Only fully shipped orders can use full refund';end if;
      if NEW.kind='cancel' and (exists(select 1 from order_fulfillment where order_id=o.id and deleted_at is null) or exists(select 1 from order_item where order_id=o.id and (fulfilled_quantity<>0 or shipped_quantity<>0 or delivered_quantity<>0))) then raise exception 'Shipped orders cannot be canceled';end if;
      if NEW.kind='refund' and not exists(select 1 from order_fulfillment l join fulfillment f on f.id=l.fulfillment_id where l.order_id=o.id and l.deleted_at is null and f.shipped_at is not null and f.canceled_at is null and f.deleted_at is null) then raise exception 'Use cancellation for unshipped orders';end if;
      NEW.id:='mrf_'||encode(sha256(convert_to(o.id,'UTF8')),'hex');NEW.created_at:=clock_timestamp();
      NEW.provider_id:=p.provider_id;NEW.session_id:=p.payment_session_id;NEW.credential_version_id:=pin.credential_version_id;
      NEW.amount:=p.amount;NEW.currency_code:=p.currency_code;NEW.payment_data_hash:=encode(sha256(convert_to(p.data::text,'UTF8')),'hex');
      NEW.baseline:=jsonb_build_object('payment',to_jsonb(p),'order',to_jsonb(o),'summary',s,'quote',gateway_oq_order(o.id),
        'captures',(select jsonb_agg(to_jsonb(c) order by id) from capture c where payment_id=p.id),
        'transactions',(select jsonb_agg(to_jsonb(t) order by id) from order_transaction t where order_id=o.id),
        'links',(select jsonb_agg(to_jsonb(l) order by id) from order_payment_collection l where order_id=o.id),
        'collection',(select to_jsonb(c) from payment_collection c where id=p.payment_collection_id),
        'items',(select jsonb_agg(to_jsonb(i) order by id) from order_item i where order_id=o.id),
        'fulfillment_links',coalesce((select jsonb_agg(to_jsonb(l) order by id) from order_fulfillment l where order_id=o.id),'[]'::jsonb),
        'fulfillments',coalesce((select jsonb_agg(to_jsonb(f) order by f.id) from fulfillment f join order_fulfillment l on l.fulfillment_id=f.id where l.order_id=o.id),'[]'::jsonb),
        'fulfillment_items',coalesce((select jsonb_agg(to_jsonb(i) order by i.id) from fulfillment_item i join order_fulfillment l on l.fulfillment_id=i.fulfillment_id where l.order_id=o.id),'[]'::jsonb));
      return NEW;
    end $$;
    drop trigger merchant_order_refund_begin on merchant_order_refund;
    create trigger merchant_order_refund_begin before insert on merchant_order_refund for each row execute function gateway_order_refund_begin();
    create function gateway_order_refund_effect_begin() returns trigger language plpgsql as $$
    declare r merchant_order_refund%rowtype;p jsonb;t timestamptz;raw jsonb;zero jsonb;summary jsonb;levels jsonb;
    begin
      perform pg_advisory_xact_lock(76124101);
      select * into r from merchant_order_refund where id=NEW.id for update;
      if r.id is null or not exists(select 1 from merchant_order_refund_confirmation where id=r.id) then raise exception 'Verified remote refund required';end if;
      p:=r.baseline->'payment';NEW.created_at:=clock_timestamp();t:=NEW.created_at;NEW.transaction_id:=txid_current();NEW.order_id:=r.order_id;
      raw:=jsonb_build_object('value',trim_scale(r.amount)::text,'precision',20);zero:=jsonb_build_object('value','0','precision',20);
      summary:=r.baseline->'summary'||jsonb_build_object('refunded_total',r.amount,'raw_refunded_total',raw,'transaction_total',0,'raw_transaction_total',zero,
        'current_order_total',0,'raw_current_order_total',zero,'accounting_total',0,'raw_accounting_total',zero,'credit_line_total',r.amount,'raw_credit_line_total',raw);
      NEW.effect:=jsonb_build_object(
        'refund',to_jsonb(jsonb_populate_record(null::refund,jsonb_build_object('id','ref_'||substring(r.id from 5),'payment_id',p->>'id','amount',r.amount,'raw_amount',raw,'status','succeeded','idempotency_key',r.id,'created_by',r.actor_id,'metadata',jsonb_build_object('merchant_refund_id',r.id),'created_at',t,'updated_at',t))),
        'transaction',to_jsonb(jsonb_populate_record(null::order_transaction,jsonb_build_object('id','ordtrx_ref_'||substring(r.id from 5),'order_id',r.order_id,'version',(r.baseline->'order'->>'version')::integer,'amount',-r.amount,'raw_amount',jsonb_build_object('value',trim_scale(-r.amount)::text,'precision',20),'currency_code',r.currency_code,'reference','refund','reference_id','ref_'||substring(r.id from 5),'created_at',t,'updated_at',t))),
        'credit',to_jsonb(jsonb_populate_record(null::order_credit_line,jsonb_build_object('id','ordcl_'||substring(r.id from 5),'order_id',r.order_id,'version',(r.baseline->'order'->>'version')::integer,'amount',r.amount,'raw_amount',raw,'reference','refund','reference_id','ref_'||substring(r.id from 5),'metadata',jsonb_build_object('merchant_refund_id',r.id),'created_at',t,'updated_at',t))),
        'collection_after',r.baseline->'collection'||jsonb_build_object('refunded_amount',r.amount,'raw_refunded_amount',raw),
        'summary_after',summary,'order_after',r.baseline->'order','levels','[]'::jsonb,'reservations','[]'::jsonb);
      if r.kind='cancel' then
        if exists(select 1 from order_fulfillment where order_id=r.order_id and deleted_at is null) then raise exception 'Cancellation raced fulfillment';end if;
        select coalesce(jsonb_agg(jsonb_build_object('before',to_jsonb(l),'after',to_jsonb(l)||jsonb_build_object('reserved_quantity',l.reserved_quantity-q.quantity,'raw_reserved_quantity',jsonb_build_object('value',trim_scale(l.reserved_quantity-q.quantity)::text,'precision',20),'updated_at',t))),'[]'::jsonb) into levels
          from (select ri.inventory_item_id,ri.location_id,sum(ri.quantity) quantity from reservation_item ri join order_item oi on oi.item_id=ri.line_item_id where oi.order_id=r.order_id and oi.deleted_at is null and ri.deleted_at is null group by ri.inventory_item_id,ri.location_id) q join inventory_level l on l.inventory_item_id=q.inventory_item_id and l.location_id=q.location_id and l.deleted_at is null;
        if exists(select 1 from jsonb_array_elements(levels) e where (e->'after'->>'reserved_quantity')::numeric<0 or (e->'before'->>'stocked_quantity')::numeric<(e->'before'->>'reserved_quantity')::numeric or (e->'before'->'raw_stocked_quantity'->>'value')::numeric is distinct from (e->'before'->>'stocked_quantity')::numeric or (e->'before'->'raw_reserved_quantity'->>'value')::numeric is distinct from (e->'before'->>'reserved_quantity')::numeric) then raise exception 'Cancellation inventory inconsistent';end if;
        NEW.effect:=NEW.effect||jsonb_build_object('order_after',r.baseline->'order'||jsonb_build_object('status','canceled','canceled_at',t),'levels',levels,'reservations',coalesce((select jsonb_agg(to_jsonb(ri)||jsonb_build_object('deleted_at',t,'updated_at',t)) from reservation_item ri join order_item oi on oi.item_id=ri.line_item_id where oi.order_id=r.order_id and oi.deleted_at is null and ri.deleted_at is null),'[]'::jsonb));
      end if;return NEW;
    end $$;
    drop trigger merchant_order_refund_effect_begin on merchant_order_refund_effect;
    create trigger merchant_order_refund_effect_begin before insert on merchant_order_refund_effect for each row execute function gateway_order_refund_effect_begin();
    create function gateway_refund_deferred_check() returns trigger language plpgsql as $$
    declare r merchant_order_refund%rowtype;e merchant_order_refund_effect%rowtype;v jsonb;part jsonb;expected jsonb;
    begin
      for r in select * from merchant_order_refund order by id loop
        select * into e from merchant_order_refund_effect where id=r.id;
        select to_jsonb(x) into v from payment x where id=r.baseline->'payment'->>'id';if v is distinct from r.baseline->'payment' then raise exception 'Refund original payment changed';end if;
        if (select jsonb_agg(to_jsonb(x) order by id) from capture x where payment_id=r.baseline->'payment'->>'id') is distinct from r.baseline->'captures' then raise exception 'Refund capture changed';end if;
        if (select jsonb_agg(to_jsonb(x) order by id) from order_payment_collection x where order_id=r.order_id) is distinct from r.baseline->'links' then raise exception 'Refund payment links changed';end if;
        if (select jsonb_agg(to_jsonb(x) order by id) from order_item x where order_id=r.order_id) is distinct from r.baseline->'items' then raise exception 'Refund order items changed';end if;
        if coalesce((select jsonb_agg(to_jsonb(x) order by id) from order_fulfillment x where order_id=r.order_id),'[]'::jsonb) is distinct from r.baseline->'fulfillment_links' then raise exception 'Refund fulfillment changed';end if;
        if coalesce((select jsonb_agg(to_jsonb(f) order by f.id) from fulfillment f join order_fulfillment l on l.fulfillment_id=f.id where l.order_id=r.order_id),'[]'::jsonb) is distinct from r.baseline->'fulfillments' then raise exception 'Refund shipment changed';end if;
        if coalesce((select jsonb_agg(to_jsonb(i) order by i.id) from fulfillment_item i join order_fulfillment l on l.fulfillment_id=i.fulfillment_id where l.order_id=r.order_id),'[]'::jsonb) is distinct from r.baseline->'fulfillment_items' then raise exception 'Refund shipment items changed';end if;
        select to_jsonb(x) into v from "order" x where id=r.order_id;expected:=case when e.id is null then r.baseline->'order' else e.effect->'order_after' end;
        if v is distinct from expected then raise exception 'Refund order changed';end if;
        select to_jsonb(x) into v from payment_collection x where id=r.baseline->'collection'->>'id';expected:=case when e.id is null then r.baseline->'collection' else e.effect->'collection_after' end;
        if v is distinct from expected then raise exception 'Refund collection changed';end if;
        select totals into v from order_summary where order_id=r.order_id and version=(r.baseline->'order'->>'version')::integer and deleted_at is null;
        expected:=case when e.id is null then r.baseline->'summary' else e.effect->'summary_after' end;
        if v is distinct from expected or (select count(*) from order_summary where order_id=r.order_id)<>1 then raise exception 'Refund summary changed';end if;
        v:=gateway_oq_order(r.order_id);
        if e.id is null then
          if v is distinct from r.baseline->'quote' or exists(select 1 from refund where payment_id=r.baseline->'payment'->>'id') then raise exception 'Pending refund graph changed';end if;
        else
          if not exists(select 1 from merchant_order_refund_confirmation where id=r.id) then raise exception 'Refund confirmation missing';end if;
          if jsonb_set(v,'{credit_lines}','[]'::jsonb) is distinct from r.baseline->'quote' then raise exception 'Refund quote changed';end if;
          if (select count(*) from order_credit_line where order_id=r.order_id)<>1 or (select to_jsonb(x) from order_credit_line x where id=e.effect->'credit'->>'id') is distinct from e.effect->'credit' then raise exception 'Refund credit changed';end if;
          if (select jsonb_agg(to_jsonb(x)) from refund x where payment_id=r.baseline->'payment'->>'id') is distinct from jsonb_build_array(e.effect->'refund') then raise exception 'Native refund changed';end if;
          if (select to_jsonb(x) from order_transaction x where id=e.effect->'transaction'->>'id') is distinct from e.effect->'transaction' then raise exception 'Refund transaction changed';end if;
          for part in select * from jsonb_array_elements(e.effect->'reservations') loop
            select to_jsonb(x) into v from reservation_item x where id=part->>'id';if v is distinct from part then raise exception 'Cancellation reservation changed';end if;
          end loop;
          if e.transaction_id=txid_current() then
            for part in select * from jsonb_array_elements(e.effect->'levels') loop
              select to_jsonb(x) into v from inventory_level x where id=part->'after'->>'id';if v is distinct from part->'after' then raise exception 'Cancellation stock not applied';end if;
            end loop;
          end if;
        end if;
        if (select jsonb_agg(to_jsonb(x) order by id) from order_transaction x where order_id=r.order_id and (e.id is null or x.id<>e.effect->'transaction'->>'id')) is distinct from r.baseline->'transactions' then raise exception 'Original transactions changed';end if;
      end loop;return null;
    end $$;
  `);
  for (const table of [
    "merchant_order_refund",
    "merchant_order_refund_effect",
    "order",
    "order_item",
    "order_fulfillment",
    "fulfillment",
    "fulfillment_item",
    "payment",
    "capture",
    "refund",
    "payment_collection",
    "order_summary",
    "order_transaction",
    "order_credit_line",
    "order_payment_collection",
    "reservation_item",
  ])
    await trx.raw(
      `create constraint trigger gateway_refund_effect_check after insert or update or delete on "${table}" deferrable initially deferred for each row execute function gateway_refund_deferred_check();create trigger gateway_refund_no_truncate before truncate on "${table}" for each statement execute function merchant_order_operation_guard();`,
    );
}
