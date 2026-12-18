import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Notification-only native accounting reader and immutable dispatch history. No payment mutation/trigger. */
export class Migration20261219150100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
 create function merchant_native_email_source(target text) returns jsonb language plpgsql stable as $$
 declare o "order"%rowtype;p payment%rowtype;pc payment_collection%rowtype;s jsonb;cid text;sid text;
 begin
  select * into o from "order" where id=target and deleted_at is null and canceled_at is null and status in ('pending','completed') and version=1 and no_notification=false;
  if o.id is null or exists(select 1 from gateway_admission_order where order_id=o.id) or exists(select 1 from gateway_admission_accounting where order_id=o.id) or exists(select 1 from merchant_order_email where order_id=o.id) or exists(select 1 from merchant_order_refund where order_id=o.id) then return null;end if;
  if (select count(*) from order_payment_collection where order_id=o.id and deleted_at is null)<>1 then return null;end if;
  select c.* into pc from payment_collection c join order_payment_collection l on l.payment_collection_id=c.id where l.order_id=o.id and l.deleted_at is null and c.deleted_at is null;
  if pc.id is null or pc.status<>'completed' or pc.currency_code<>o.currency_code or (select count(*) from order_payment_collection where payment_collection_id=pc.id and deleted_at is null)<>1 or (select count(*) from payment where payment_collection_id=pc.id)<>1 then return null;end if;
  select * into p from payment where payment_collection_id=pc.id and deleted_at is null and canceled_at is null and captured_at is not null and provider_id in ('pp_stripe_stripe','pp_moyasar_moyasar','pp_iyzico_iyzico');
  if p.id is null or p.amount<=0 or p.currency_code<>o.currency_code or (p.raw_amount->>'value')::numeric is distinct from p.amount or pc.amount is distinct from p.amount or pc.captured_amount is distinct from p.amount or pc.authorized_amount is distinct from p.amount or coalesce(pc.refunded_amount,0)<>0 or exists(select 1 from refund where payment_id=p.id) then return null;end if;
  if (select coalesce(sum(amount),0) from capture where payment_id=p.id and deleted_at is null)<>p.amount or exists(select 1 from capture where payment_id=p.id and (deleted_at is not null or amount<=0 or (raw_amount->>'value')::numeric is distinct from amount)) then return null;end if;
  if not exists(select 1 from payment_session where id=p.payment_session_id and payment_collection_id=pc.id and status='authorized' and currency_code=o.currency_code and amount=p.amount and deleted_at is null) then return null;end if;
  if (select count(*) from order_cart where order_id=o.id and deleted_at is null)<>1 then return null;end if;
  select l.cart_id into cid from order_cart l join cart c on c.id=l.cart_id where l.order_id=o.id and l.deleted_at is null and c.deleted_at is null and c.completed_at is not null and c.currency_code=o.currency_code;
  if cid is null or (select count(*) from order_cart where cart_id=cid and deleted_at is null)<>1 or (select count(*) from cart_payment_collection where cart_id=cid and deleted_at is null)<>1 or not exists(select 1 from cart_payment_collection where cart_id=cid and payment_collection_id=pc.id and deleted_at is null) then return null;end if;
  select totals into s from order_summary where order_id=o.id and version=o.version and deleted_at is null;
  if (select count(*) from order_summary where order_id=o.id)<>1 or s is null or (s->>'paid_total')::numeric is distinct from p.amount or (s->>'transaction_total')::numeric is distinct from p.amount or (s->>'pending_difference')::numeric is distinct from 0 or (s->>'refunded_total')::numeric is distinct from 0 or (s->>'current_order_total')::numeric is distinct from p.amount or exists(select 1 from order_credit_line where order_id=o.id) then return null;end if;
  if (select count(*) from order_transaction where order_id=o.id)<>(select count(*) from capture where payment_id=p.id) or exists(select 1 from capture c where c.payment_id=p.id and (select count(*) from order_transaction t where t.order_id=o.id and t.reference='capture' and t.reference_id=c.id and t.amount=c.amount and t.currency_code=o.currency_code and t.version=o.version and t.deleted_at is null)<>1) then return null;end if;
  if exists(select 1 from order_item where order_id=o.id and (deleted_at is not null or return_requested_quantity<>0 or return_received_quantity<>0 or return_dismissed_quantity<>0 or written_off_quantity<>0)) then return null;end if;
  return jsonb_build_object('order_id',o.id,'display_id',o.display_id::text,'email',o.email,'locale',o.locale,'currency',o.currency_code,'amount',trim_scale(p.amount)::text,'payment_id',p.id,'captured_at',p.captured_at,'provider_id',p.provider_id);
 end $$;
 create table merchant_native_order_email(
  order_id text primary key,payment_id text not null unique,
  kind text not null default 'native-paid-v1' check(kind='native-paid-v1'),
  state text not null check(state in ('unknown','accepted','review')),
  source_hash text not null check(source_hash ~ '^[a-f0-9]{64}$'),message_hash text check(message_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default clock_timestamp(),accepted_at timestamptz,
  check((state='review' and message_hash is null) or (state in ('unknown','accepted') and message_hash is not null)),check((state='accepted')=(accepted_at is not null))
 );
 create function merchant_native_order_email_guard() returns trigger language plpgsql as $$
 declare source jsonb;
 begin
  if TG_OP='INSERT' then
   source:=merchant_native_email_source(NEW.order_id);
   if NEW.state not in ('unknown','review') or source is null or NEW.payment_id is distinct from source->>'payment_id' or NEW.source_hash is distinct from encode(sha256(convert_to(source::text,'UTF8')),'hex') then raise exception 'Committed native captured order required';end if;
   return NEW;
  end if;
  if TG_OP='UPDATE' and OLD.state='unknown' and NEW.state='accepted' and NEW.order_id=OLD.order_id and NEW.payment_id=OLD.payment_id and NEW.kind=OLD.kind and NEW.source_hash=OLD.source_hash and NEW.message_hash=OLD.message_hash and NEW.created_at=OLD.created_at and NEW.accepted_at is not null then return NEW;end if;
  raise exception 'Native receipt history cannot be reset or removed';
 end $$;
 create trigger merchant_native_order_email_guard before insert or update or delete on merchant_native_order_email for each row execute function merchant_native_order_email_guard();
 create trigger merchant_native_order_email_truncate before truncate on merchant_native_order_email for each statement execute function merchant_native_order_email_guard();
 `);
  }
  override async down(): Promise<void> {
    this.addSql(
      `lock table merchant_native_order_email in access exclusive mode;do $$ begin if exists(select 1 from merchant_native_order_email) then raise exception 'Native receipt history exists';end if;end $$;drop table merchant_native_order_email;drop function merchant_native_order_email_guard();drop function merchant_native_email_source(text);`,
    );
  }
}
