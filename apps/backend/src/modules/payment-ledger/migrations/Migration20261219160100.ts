import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Notification-only consumer of the immutable confirmed full-refund/cancellation effect. */
export class Migration20261219160100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
 create function merchant_refund_email_source(target text) returns jsonb language sql stable as $$
 select jsonb_build_object('order_id',r.order_id,'refund_id',r.id,'kind',r.kind,'display_id',r.baseline->'order'->>'display_id','email',r.baseline->'order'->>'email','locale',r.baseline->'order'->>'locale','currency',r.currency_code,'amount',trim_scale(r.amount)::text,'completed_at',e.created_at)
 from merchant_order_refund r join merchant_order_refund_confirmation c on c.id=r.id join merchant_order_refund_effect e on e.id=r.id and e.order_id=r.order_id
 join "order" o on o.id=r.order_id join refund f on f.id=e.effect->'refund'->>'id'
 join order_transaction t on t.id=e.effect->'transaction'->>'id'
 join order_credit_line cl on cl.id=e.effect->'credit'->>'id'
 join payment_collection pc on pc.id=e.effect->'collection_after'->>'id'
 join order_summary s on s.order_id=r.order_id and s.version=(r.baseline->'order'->>'version')::integer and s.deleted_at is null
 where r.order_id=target and r.kind in ('cancel','refund') and r.amount>0
 and (r.baseline->'order'->>'no_notification')::boolean=false
 and to_jsonb(o)=e.effect->'order_after' and to_jsonb(f)=e.effect->'refund'
 and to_jsonb(t)=e.effect->'transaction' and to_jsonb(cl)=e.effect->'credit'
 and to_jsonb(pc)=e.effect->'collection_after' and s.totals=e.effect->'summary_after'
 $$;
 create table merchant_refund_email(
  order_id text primary key,refund_id text not null unique references merchant_order_refund_effect(id),
  kind text not null default 'refund-result-v1' check(kind='refund-result-v1'),
  state text not null check(state in ('unknown','accepted','review')),
  source_hash text not null check(source_hash ~ '^[a-f0-9]{64}$'),message_hash text check(message_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default clock_timestamp(),accepted_at timestamptz,
  check((state='review' and message_hash is null) or (state in ('unknown','accepted') and message_hash is not null)),check((state='accepted')=(accepted_at is not null))
 );
 create function merchant_refund_email_guard() returns trigger language plpgsql as $$
 declare source jsonb;
 begin
  if TG_OP='INSERT' then
   source:=merchant_refund_email_source(NEW.order_id);
   if NEW.state not in ('unknown','review') or source is null or NEW.refund_id is distinct from source->>'refund_id' or NEW.source_hash is distinct from encode(sha256(convert_to(source::text,'UTF8')),'hex') then raise exception 'Committed confirmed refund accounting required';end if;
   return NEW;
  end if;
  if TG_OP='UPDATE' and OLD.state='unknown' and NEW.state='accepted' and NEW.order_id=OLD.order_id and NEW.refund_id=OLD.refund_id and NEW.kind=OLD.kind and NEW.source_hash=OLD.source_hash and NEW.message_hash=OLD.message_hash and NEW.created_at=OLD.created_at and NEW.accepted_at is not null then return NEW;end if;
  raise exception 'Refund notice history cannot be reset or removed';
 end $$;
 create trigger merchant_refund_email_guard before insert or update or delete on merchant_refund_email for each row execute function merchant_refund_email_guard();
 create trigger merchant_refund_email_truncate before truncate on merchant_refund_email for each statement execute function merchant_refund_email_guard();
 `);
  }
  override async down(): Promise<void> {
    this.addSql(
      `lock table merchant_refund_email in access exclusive mode;do $$ begin if exists(select 1 from merchant_refund_email) then raise exception 'Refund notice history exists';end if;end $$;drop table merchant_refund_email;drop function merchant_refund_email_guard();drop function merchant_refund_email_source(text);`,
    );
  }
}
