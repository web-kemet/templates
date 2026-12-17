import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Native guard installation is explicit, after native schema creation, not module-order guessed. */
export class Migration20261217110100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table gateway_admission_freeze(
      admission_id text primary key references gateway_order_admission(id) on delete restrict,
      cart_id text not null unique,
      native_evidence jsonb not null check(jsonb_typeof(native_evidence)='object'),
      created_at timestamptz not null default clock_timestamp()
    );`);
    this.addSql(
      `create function gateway_admission_freeze_immutable() returns trigger language plpgsql as $$ begin raise exception 'Admission freeze evidence is append-only'; end $$;`,
    );
    this.addSql(
      `create trigger gateway_admission_freeze_immutable before update or delete on gateway_admission_freeze for each row execute function gateway_admission_freeze_immutable();`,
    );
    this.addSql(
      `create trigger gateway_admission_freeze_no_truncate before truncate on gateway_admission_freeze for each statement execute function gateway_admission_freeze_immutable();`,
    );
  }
  override async down(): Promise<void> {
    this.addSql(
      `lock table gateway_admission_freeze in access exclusive mode;`,
    );
    this.addSql(
      `do $$ begin if exists(select 1 from gateway_admission_freeze) then raise exception 'Cannot downgrade: durable freeze evidence exists'; end if; if exists(select 1 from pg_proc where proname='gateway_native_freeze_projection' and pronamespace=current_schema()::regnamespace) then raise exception 'Cannot downgrade: native freeze guards installed'; end if; end $$;`,
    );
    this.addSql(
      `drop table gateway_admission_freeze; drop function gateway_admission_freeze_immutable();`,
    );
  }
}
