import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Append-only native materialization identity; native FK/guards installed after native schema. */
export class Migration20261217120100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table gateway_admission_order(
      admission_id text primary key references gateway_order_admission(id) on delete restrict,
      order_id text not null unique,
      created_at timestamptz not null default clock_timestamp()
    );`);
    this.addSql(
      `create function gateway_admission_order_immutable() returns trigger language plpgsql as $$ begin raise exception 'Admission order identity is append-only'; end $$;`,
    );
    this.addSql(
      `create trigger gateway_admission_order_immutable before update or delete on gateway_admission_order for each row execute function gateway_admission_order_immutable();`,
    );
    this.addSql(
      `create trigger gateway_admission_order_no_truncate before truncate on gateway_admission_order for each statement execute function gateway_admission_order_immutable();`,
    );
  }
  override async down(): Promise<void> {
    this.addSql(`lock table gateway_admission_order in access exclusive mode;`);
    this.addSql(
      `do $$ begin if exists(select 1 from gateway_admission_order) then raise exception 'Cannot downgrade: bound native order exists'; end if; if to_regclass('gateway_native_order_authority') is not null then raise exception 'Cannot downgrade: native order guards installed'; end if; end $$;`,
    );
    this.addSql(
      `drop table gateway_admission_order; drop function gateway_admission_order_immutable();`,
    );
  }
}
