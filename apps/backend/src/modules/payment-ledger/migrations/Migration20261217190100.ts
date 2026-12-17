import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261217190100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table "iyzico_refund_attempt" (
 "id" text primary key,"session_id" text not null unique,
 "payment_key" text not null unique check(payment_key ~ '^[a-f0-9]{64}$'),
 "request_hash" text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 "state" text not null default 'creating' check(state in ('creating','ready')),
 "receipt" jsonb null,
 "created_at" timestamptz not null default now(),"updated_at" timestamptz not null default now(),"deleted_at" timestamptz null,
 constraint "iyzico_refund_ready_data" check((state='creating' and receipt is null) or (state='ready' and receipt is not null))
 );
 create function iyzico_refund_attempt_guard() returns trigger language plpgsql as $$
 begin
 if TG_OP in ('DELETE','TRUNCATE') then raise exception 'iyzico refund attempts cannot be removed';end if;
 if OLD.state<>'creating' or NEW.state<>'ready' or NEW.receipt is null or
 NEW.id is distinct from OLD.id or NEW.session_id is distinct from OLD.session_id or
 NEW.request_hash is distinct from OLD.request_hash or NEW.payment_key is distinct from OLD.payment_key or NEW.created_at is distinct from OLD.created_at or NEW.deleted_at is distinct from OLD.deleted_at
 then raise exception 'iyzico refund attempt transition is not allowed';end if;
 return NEW;end $$;
 create trigger iyzico_refund_attempt_update before update or delete on iyzico_refund_attempt for each row execute function iyzico_refund_attempt_guard();
 create trigger iyzico_refund_attempt_truncate before truncate on iyzico_refund_attempt for each statement execute function iyzico_refund_attempt_guard();`);
  }
  override async down(): Promise<void> {
    this.addSql(`lock table iyzico_refund_attempt in access exclusive mode;
 do $$ begin if exists(select 1 from iyzico_refund_attempt) then raise exception 'Cannot downgrade: iyzico refund attempt evidence exists';end if;end $$;
 drop table iyzico_refund_attempt;drop function iyzico_refund_attempt_guard();`);
  }
}
