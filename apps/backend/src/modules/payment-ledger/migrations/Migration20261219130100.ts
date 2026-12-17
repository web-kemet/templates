import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Small dispatch journal only; no new payment/order writes, broker or generalized messaging framework. */
export class Migration20261219130100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
    create table merchant_order_email (
      order_id text primary key references gateway_admission_accounting(order_id),
      kind text not null default 'paid-v1' check(kind='paid-v1'),
      state text not null check(state in ('unknown','accepted','review')),
      message_hash text check(message_hash ~ '^[a-f0-9]{64}$'),
      created_at timestamptz not null default clock_timestamp(),
      accepted_at timestamptz,
      check((state='review' and message_hash is null) or (state in ('unknown','accepted') and message_hash is not null)),
      check((state='accepted')=(accepted_at is not null))
    );
    create function merchant_order_email_guard() returns trigger language plpgsql as $$
    begin
      if TG_OP='INSERT' then
        if NEW.state not in ('unknown','review') or not exists(select 1 from gateway_admission_accounting a join gateway_admission_paid_event e on e.admission_id=a.admission_id where a.order_id=NEW.order_id and e.type='gateway.order.paid.v1') then raise exception 'Paid source required for email dispatch';end if;
        return NEW;
      end if;
      if TG_OP='UPDATE' and OLD.state='unknown' and NEW.state='accepted' and NEW.order_id=OLD.order_id
        and NEW.kind=OLD.kind and NEW.message_hash=OLD.message_hash and NEW.created_at=OLD.created_at and NEW.accepted_at is not null then return NEW;end if;
      raise exception 'Order email dispatch cannot be reset or removed';
    end $$;
    create trigger merchant_order_email_guard before insert or update or delete on merchant_order_email for each row execute function merchant_order_email_guard();
    create trigger merchant_order_email_truncate before truncate on merchant_order_email for each statement execute function merchant_order_email_guard();
  `);
  }
  override async down(): Promise<void> {
    this.addSql(`lock table merchant_order_email in access exclusive mode;
    do $$ begin if exists(select 1 from merchant_order_email) then raise exception 'Order email dispatch history exists';end if;end $$;
    drop table merchant_order_email;drop function merchant_order_email_guard();`);
  }
}
