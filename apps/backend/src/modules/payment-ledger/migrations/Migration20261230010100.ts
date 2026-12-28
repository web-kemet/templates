import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Native financial intake only. Does not issue, number, sign or submit a legal invoice. */
export class Migration20261230010100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
 create table saudi_native_fiscal_event(
   id text primary key,installation_id text null,payment_environment text null check(payment_environment in ('test','live')),order_id text not null,kind text not null check(kind in ('invoice','credit_note')),
   reference_id text not null,source jsonb not null check(jsonb_typeof(source)='object'),
   created_at timestamptz not null default clock_timestamp(),unique(kind,reference_id)
 );
 create index saudi_native_fiscal_event_order on saudi_native_fiscal_event(order_id,created_at,id);
 create index saudi_native_fiscal_event_intake on saudi_native_fiscal_event(installation_id,payment_environment,created_at,id);
 create table saudi_order_document(
   id text primary key check(id ~ '^sod_[a-f0-9]{64}$'),event_id text not null unique references saudi_native_fiscal_event(id),
   installation_id text not null,environment text not null check(environment in ('test','production')),
   order_id text not null,kind text not null check(kind in ('invoice','credit_note')),
   original_id text null references saudi_order_document(id),
   state text not null check(state in ('awaiting_production_issuer','test_source_connected','review_required')),
   reason text not null,source_digest text not null check(source_digest ~ '^[a-f0-9]{64}$'),
   document jsonb null check(document is null or jsonb_typeof(document)='object'),
   created_at timestamptz not null default clock_timestamp(),
   check((kind='invoice' and original_id is null) or kind='credit_note'),
   check((state='review_required' and document is null) or (state<>'review_required' and document is not null)),
   check(state<>'awaiting_production_issuer' or environment='production'),
   check(state<>'test_source_connected' or environment='test')
 );
 create unique index saudi_order_document_invoice on saudi_order_document(installation_id,order_id) where kind='invoice';
 create index saudi_order_document_read on saudi_order_document(installation_id,created_at desc,id);
 create index saudi_order_document_original on saudi_order_document(original_id,created_at,id);
 create function saudi_fiscal_connection_immutable() returns trigger language plpgsql as $$begin raise exception 'Saudi fiscal source history is immutable';end$$;
 create trigger saudi_native_fiscal_event_immutable before update or delete on saudi_native_fiscal_event for each row execute function saudi_fiscal_connection_immutable();
 create trigger saudi_native_fiscal_event_truncate before truncate on saudi_native_fiscal_event for each statement execute function saudi_fiscal_connection_immutable();
 create trigger saudi_order_document_immutable before update or delete on saudi_order_document for each row execute function saudi_fiscal_connection_immutable();
 create trigger saudi_order_document_truncate before truncate on saudi_order_document for each statement execute function saudi_fiscal_connection_immutable();
 create function saudi_capture_fiscal_source(target text) returns jsonb language plpgsql as $$
 declare o "order"%rowtype;p payment%rowtype;pc payment_collection%rowtype;pin jsonb;result jsonb;
 begin
   select * into o from "order" where id=target;
   if o.id is null or o.currency_code<>'sar' then return null;end if;
   select pay.* into p from payment pay join order_payment_collection l on l.payment_collection_id=pay.payment_collection_id where l.order_id=target and l.deleted_at is null and pay.deleted_at is null order by pay.id limit 1;
   if p.id is null then return null;end if;
   select * into pc from payment_collection where id=p.payment_collection_id;
   select jsonb_build_object('installation_id',s.installation_id,'environment',s.environment,'gateway',s.gateway,'session_id',s.session_id,'amount_minor',s.amount_minor,'currency',s.currency,'credential_version_id',s.credential_version_id) into pin from merchant_payment_session s where s.session_id=p.payment_session_id;
   result:=jsonb_build_object('schema',1,'order',to_jsonb(o)-'metadata','payment',to_jsonb(p)-'data'-'metadata','collection',to_jsonb(pc)-'metadata','pin',pin,
     'links',(select coalesce(jsonb_agg(to_jsonb(l) order by l.id),'[]'::jsonb) from order_payment_collection l where l.order_id=target),
     'collection_orders',(select count(*) from order_payment_collection where payment_collection_id=p.payment_collection_id and deleted_at is null),
     'payment_count',(select count(*) from payment where payment_collection_id=p.payment_collection_id),
     'captures',(select coalesce(jsonb_agg(to_jsonb(c)-'metadata' order by c.id),'[]'::jsonb) from capture c where c.payment_id=p.id),
     'capture_transactions',(select coalesce(jsonb_agg(to_jsonb(t) order by t.id),'[]'::jsonb) from order_transaction t where t.order_id=target and t.reference='capture'),
     'shipping_address',(select to_jsonb(a)-'metadata' from order_address a where a.id=o.shipping_address_id),
     'billing_address',(select to_jsonb(a)-'metadata' from order_address a where a.id=o.billing_address_id),
     'summary',(select s.totals from order_summary s where s.order_id=target and s.version=o.version and s.deleted_at is null order by s.id limit 1),
     'lines',(select coalesce(jsonb_agg(jsonb_build_object('id',li.id,'title',li.title,'quantity',oi.quantity,'raw_quantity',oi.raw_quantity,'unit_price',li.unit_price,'raw_unit_price',li.raw_unit_price,'is_tax_inclusive',li.is_tax_inclusive,'deleted_at',coalesce(oi.deleted_at,li.deleted_at),
       'tax_lines',(select coalesce(jsonb_agg(jsonb_build_object('rate',t.rate,'raw_rate',to_jsonb(t)->'raw_rate') order by t.id),'[]'::jsonb) from order_line_item_tax_line t where t.item_id=li.id and t.deleted_at is null),
       'adjustments',(select coalesce(jsonb_agg(jsonb_build_object('amount',a.amount,'raw_amount',a.raw_amount,'is_tax_inclusive',coalesce((to_jsonb(a)->>'is_tax_inclusive')::boolean,false)) order by a.id),'[]'::jsonb) from order_line_item_adjustment a where a.item_id=li.id and a.deleted_at is null)) order by li.id),'[]'::jsonb) from order_item oi join order_line_item li on li.id=oi.item_id where oi.order_id=target and oi.version=o.version),
     'shipping',(select coalesce(jsonb_agg(jsonb_build_object('id',sm.id,'title',sm.name,'amount',sm.amount,'raw_amount',sm.raw_amount,'is_tax_inclusive',sm.is_tax_inclusive,'deleted_at',coalesce(os.deleted_at,sm.deleted_at),
       'tax_lines',(select coalesce(jsonb_agg(jsonb_build_object('rate',t.rate,'raw_rate',to_jsonb(t)->'raw_rate') order by t.id),'[]'::jsonb) from order_shipping_method_tax_line t where t.shipping_method_id=sm.id and t.deleted_at is null),
       'adjustments',(select coalesce(jsonb_agg(jsonb_build_object('amount',a.amount,'raw_amount',a.raw_amount,'is_tax_inclusive',coalesce((to_jsonb(a)->>'is_tax_inclusive')::boolean,false)) order by a.id),'[]'::jsonb) from order_shipping_method_adjustment a where a.shipping_method_id=sm.id and a.deleted_at is null)) order by sm.id),'[]'::jsonb) from order_shipping os join order_shipping_method sm on sm.id=os.shipping_method_id where os.order_id=target and os.version=o.version),
     'credit_lines',(select coalesce(jsonb_agg(to_jsonb(c) order by c.id),'[]'::jsonb) from order_credit_line c where c.order_id=target and c.deleted_at is null));
   return result;
 end$$;
 create function saudi_native_fiscal_intake() returns trigger language plpgsql as $$
 declare source jsonb;original jsonb;binding jsonb;r refund%rowtype;partial jsonb;full_refund jsonb;event_key text;
 begin
   if NEW.reference not in ('capture','refund') or NEW.deleted_at is not null then return null;end if;
   if not exists(select 1 from "order" where id=NEW.order_id and currency_code='sar') then return null;end if;
   if NEW.reference='capture' then
     source:=saudi_capture_fiscal_source(NEW.order_id);
     if source is null then return null;end if;
     if (select coalesce(sum((c->>'amount')::numeric),0) from jsonb_array_elements(source->'captures') c)<(source->'payment'->>'amount')::numeric then return null;end if;
     if octet_length(source::text)>1048576 then source:=jsonb_build_object('schema',1,'pin',source->'pin','review_reason','source_exceeds_bounds');end if;
     insert into saudi_native_fiscal_event(id,installation_id,payment_environment,order_id,kind,reference_id,source) values('invoice:'||NEW.order_id,source->'pin'->>'installation_id',source->'pin'->>'environment',NEW.order_id,'invoice',NEW.order_id,source) on conflict do nothing;
   else
     select * into r from refund where id=NEW.reference_id and status='succeeded' and deleted_at is null;
     if r.id is null then return null;end if;
     select e.source into original from saudi_native_fiscal_event e where e.id='invoice:'||NEW.order_id;
     select jsonb_build_object('id',c.id,'order_id',c.order_id,'items',c.items,'shipping_amount',c.shipping_amount,'amount',c.amount,'effect',e.effect->'refund') into partial from merchant_partial_refund c join merchant_partial_refund_effect e on e.id=c.id where e.effect->'refund'->>'id'=r.id;
     select jsonb_build_object('id',c.id,'order_id',c.order_id,'kind',c.kind,'amount',c.amount,'effect',e.effect->'refund') into full_refund from merchant_order_refund c join merchant_order_refund_effect e on e.id=c.id where e.effect->'refund'->>'id'=r.id;
     select jsonb_build_object('installation_id',s.installation_id,'environment',s.environment) into binding from payment p join merchant_payment_session s on s.session_id=p.payment_session_id where p.id=r.payment_id;
     source:=jsonb_build_object('schema',1,'original_source',original,'refund',to_jsonb(r)-'metadata','transaction',to_jsonb(NEW),'partial',partial,'full_refund',full_refund);
     if octet_length(source::text)>1048576 then source:=jsonb_build_object('schema',1,'original_source',jsonb_build_object('pin',original->'pin'),'review_reason','source_exceeds_bounds');end if;
     insert into saudi_native_fiscal_event(id,installation_id,payment_environment,order_id,kind,reference_id,source) values('credit:'||r.id,binding->>'installation_id',binding->>'environment',NEW.order_id,'credit_note',r.id,source) on conflict do nothing;
   end if;
   return null;
 end$$;
 create function saudi_native_fiscal_event_begin() returns trigger language plpgsql as $$begin if pg_trigger_depth()<2 then raise exception 'Native accounting transaction required for fiscal intake';end if;return NEW;end$$;
 create trigger saudi_native_fiscal_event_begin before insert on saudi_native_fiscal_event for each row execute function saudi_native_fiscal_event_begin();
 create constraint trigger saudi_native_fiscal_intake after insert on order_transaction deferrable initially deferred for each row execute function saudi_native_fiscal_intake();
 `);
  }
  override async down(): Promise<void> {
    this.addSql(
      `lock table saudi_native_fiscal_event,saudi_order_document,order_transaction in access exclusive mode;do $$begin if exists(select 1 from saudi_native_fiscal_event) or exists(select 1 from saudi_order_document) then raise exception 'Saudi fiscal source history prevents downgrade';end if;end$$;drop trigger saudi_native_fiscal_intake on order_transaction;drop function saudi_native_fiscal_intake();drop function saudi_capture_fiscal_source(text);drop table saudi_order_document;drop table saudi_native_fiscal_event;drop function saudi_native_fiscal_event_begin();drop function saudi_fiscal_connection_immutable();`,
    );
  }
}
