import { Migration } from "@medusajs/framework/mikro-orm/migrations";

/** Post-schema accounting guards are installed explicitly, never at module startup. */
export class Migration20261217150100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table gateway_admission_accounting(
      admission_id text primary key references gateway_checkout_preparation(admission_id) on delete restrict,
      order_id text not null unique references gateway_admission_order(order_id) on delete restrict,
      payment_id text not null unique,
      capture_id text not null unique,
      transaction_id text not null unique,
      initial_collection jsonb not null,
      initial_summary jsonb not null,
      completed_at timestamptz not null
    );
    create table gateway_admission_paid_event(
      admission_id text primary key references gateway_admission_accounting(admission_id) on delete restrict,
      type text not null check(type='gateway.order.paid.v1'),
      created_at timestamptz not null default clock_timestamp()
    );
    create function gateway_admission_accounting_immutable() returns trigger language plpgsql as $$ begin raise exception 'Admission accounting history is append-only'; end $$;
    create trigger gateway_admission_accounting_immutable before update or delete on gateway_admission_accounting for each row execute function gateway_admission_accounting_immutable();
    create trigger gateway_admission_accounting_truncate before truncate on gateway_admission_accounting for each statement execute function gateway_admission_accounting_immutable();
    create trigger gateway_admission_paid_event_immutable before update or delete on gateway_admission_paid_event for each row execute function gateway_admission_accounting_immutable();
    create trigger gateway_admission_paid_event_truncate before truncate on gateway_admission_paid_event for each statement execute function gateway_admission_accounting_immutable();`);
  }
  override async down(): Promise<void> {
    this
      .addSql(`lock table gateway_admission_accounting,gateway_admission_paid_event in access exclusive mode;
      do $$ begin if exists(select 1 from gateway_admission_accounting) or exists(select 1 from pg_proc where proname='gateway_assert_admission_accounting' and pronamespace=current_schema()::regnamespace) then raise exception 'Cannot downgrade: admission accounting exists or guards installed'; end if; end $$;
      drop table gateway_admission_paid_event;drop table gateway_admission_accounting;drop function gateway_admission_accounting_immutable();`);
  }
}
