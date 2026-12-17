import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261217180100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table "iyzico_checkout_attempt" (
 "id" text primary key,"session_id" text not null unique,
 "request_hash" text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 "state" text not null default 'creating' check(state in ('creating','ready')),
 "session_data" jsonb null,
 "created_at" timestamptz not null default now(),"updated_at" timestamptz not null default now(),"deleted_at" timestamptz null,
 constraint "iyzico_ready_data" check((state='creating' and session_data is null) or (state='ready' and session_data is not null))
 );
 create function iyzico_attempt_guard() returns trigger language plpgsql as $$
 begin
 if TG_OP in ('DELETE','TRUNCATE') then raise exception 'iyzico attempts cannot be removed';end if;
 if OLD.state<>'creating' or NEW.state<>'ready' or NEW.session_data is null or
 NEW.id is distinct from OLD.id or NEW.session_id is distinct from OLD.session_id or
 NEW.request_hash is distinct from OLD.request_hash or NEW.created_at is distinct from OLD.created_at or NEW.deleted_at is distinct from OLD.deleted_at
 then raise exception 'iyzico attempt transition is not allowed';end if;
 return NEW;end $$;
 create trigger iyzico_attempt_update before update or delete on iyzico_checkout_attempt for each row execute function iyzico_attempt_guard();
 create trigger iyzico_attempt_truncate before truncate on iyzico_checkout_attempt for each statement execute function iyzico_attempt_guard();`);
  }
  override async down(): Promise<void> {
    this.addSql(`lock table iyzico_checkout_attempt in access exclusive mode;
 do $$ begin if exists(select 1 from iyzico_checkout_attempt) then raise exception 'Cannot downgrade: iyzico attempt evidence exists';end if;end $$;
 drop table iyzico_checkout_attempt;drop function iyzico_attempt_guard();`);
  }
}
