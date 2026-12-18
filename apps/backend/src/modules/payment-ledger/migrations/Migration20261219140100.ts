import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Additive shipment-email history. Existing payment receipts and shipment/stock transactions are unchanged. */
export class Migration20261219140100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
 create table merchant_shipment_email(
  order_id text primary key references gateway_admission_accounting(order_id),
  dispatch_id text not null unique references merchant_order_dispatch(id),
  kind text not null default 'shipped-v1' check(kind='shipped-v1'),
  state text not null check(state in ('unknown','accepted','review')),
  message_hash text check(message_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default clock_timestamp(),accepted_at timestamptz,
  check((state='review' and message_hash is null) or (state in ('unknown','accepted') and message_hash is not null)),
  check((state='accepted')=(accepted_at is not null))
 );
 create function merchant_shipment_email_guard() returns trigger language plpgsql as $$
 begin
  if TG_OP='INSERT' then
   if NEW.state not in ('unknown','review') or not exists(select 1 from merchant_order_dispatch d join gateway_admission_accounting a on a.order_id=d.order_id join gateway_admission_paid_event e on e.admission_id=a.admission_id where d.id=NEW.dispatch_id and d.order_id=NEW.order_id and e.type='gateway.order.paid.v1') then raise exception 'Committed paid shipment required';end if;
   return NEW;
  end if;
  if TG_OP='UPDATE' and OLD.state='unknown' and NEW.state='accepted' and NEW.order_id=OLD.order_id and NEW.dispatch_id=OLD.dispatch_id and NEW.kind=OLD.kind and NEW.message_hash=OLD.message_hash and NEW.created_at=OLD.created_at and NEW.accepted_at is not null then return NEW;end if;
  raise exception 'Shipment email history cannot be reset or removed';
 end $$;
 create trigger merchant_shipment_email_guard before insert or update or delete on merchant_shipment_email for each row execute function merchant_shipment_email_guard();
 create trigger merchant_shipment_email_truncate before truncate on merchant_shipment_email for each statement execute function merchant_shipment_email_guard();
 `);
  }
  override async down(): Promise<void> {
    this.addSql(
      `lock table merchant_shipment_email in access exclusive mode;do $$ begin if exists(select 1 from merchant_shipment_email) then raise exception 'Shipment email history exists';end if;end $$;drop table merchant_shipment_email;drop function merchant_shipment_email_guard();`,
    );
  }
}
