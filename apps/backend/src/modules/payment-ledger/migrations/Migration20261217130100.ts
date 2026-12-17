import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261217130100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table gateway_admission_inventory(
   id text primary key,admission_id text not null references gateway_admission_order(admission_id) on delete restrict,
   line_item_id text not null,inventory_item_id text not null,location_id text not null,
   quantity numeric not null check(quantity>0 and quantity=trunc(quantity)),
   reservation_id text not null unique,created_at timestamptz not null default clock_timestamp(),
   unique(admission_id,line_item_id,inventory_item_id)
  );`);
    this.addSql(
      `create function gateway_admission_inventory_immutable() returns trigger language plpgsql as $$ begin raise exception 'Admission inventory commitment is append-only'; end $$;`,
    );
    this.addSql(
      `create trigger gateway_admission_inventory_immutable before update or delete on gateway_admission_inventory for each row execute function gateway_admission_inventory_immutable(); create trigger gateway_admission_inventory_no_truncate before truncate on gateway_admission_inventory for each statement execute function gateway_admission_inventory_immutable();`,
    );
  }
  override async down(): Promise<void> {
    this.addSql(
      `lock table gateway_admission_inventory in access exclusive mode;do $$ begin if exists(select 1 from gateway_admission_inventory) then raise exception 'Cannot downgrade: inventory commitments exist'; end if;end $$;drop table gateway_admission_inventory;drop function gateway_admission_inventory_immutable();`,
    );
  }
}
