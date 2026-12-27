import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261228000100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
    create table zatca_merchant_setup_event(
      id text primary key check(id ~ '^[a-f0-9]{32}$'),
      installation text not null,
      version text not null references zatca_simulation_identity(version) on delete restrict,
      actor_id text not null check(actor_id ~ '^user_[A-Za-z0-9]+$'),
      operation text not null check(operation in ('prepare','enroll_requested','retire')),
      created_at timestamptz not null default clock_timestamp()
    );
    create index zatca_merchant_setup_event_installation on zatca_merchant_setup_event(installation,created_at);
    create function zatca_merchant_setup_event_guard() returns trigger language plpgsql as $$begin raise exception 'Fiscal setup history is immutable';end$$;
    create trigger zatca_merchant_setup_event_guard before update or delete on zatca_merchant_setup_event for each row execute function zatca_merchant_setup_event_guard();
    create trigger zatca_merchant_setup_event_truncate before truncate on zatca_merchant_setup_event for each statement execute function zatca_merchant_setup_event_guard();
  `);
  }
  override async down(): Promise<void> {
    this.addSql(
      `lock table zatca_merchant_setup_event in access exclusive mode;do $$begin if exists(select 1 from zatca_merchant_setup_event) then raise exception 'Fiscal setup history prevents downgrade';end if;end$$;drop table zatca_merchant_setup_event;drop function zatca_merchant_setup_event_guard();`,
    );
  }
}
