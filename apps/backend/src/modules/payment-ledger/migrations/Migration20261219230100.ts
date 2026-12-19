import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Original conventional payment/reservation enrollment, fail-closed until explicit guard installation. */
export class Migration20261219230100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table merchant_conventional_shipping (
      id text primary key,order_id text not null unique references "order"(id),actor_id text not null,
      created_at timestamptz not null,completed_at timestamptz not null,funding jsonb not null,inventory jsonb not null);
      create trigger merchant_conventional_shipping_immutable before update or delete on merchant_conventional_shipping for each row execute function merchant_order_operation_guard();
      create trigger merchant_conventional_shipping_truncate before truncate on merchant_conventional_shipping for each statement execute function merchant_order_operation_guard();
      create function merchant_conventional_shipping_uninstalled() returns trigger language plpgsql as $$ begin raise exception 'Conventional shipping guards not installed';end $$;
      create trigger merchant_conventional_shipping_begin before insert on merchant_conventional_shipping for each row execute function merchant_conventional_shipping_uninstalled();
      create table merchant_shipping_install(version integer primary key check(version=1));
      create trigger merchant_shipping_install_immutable before update or delete on merchant_shipping_install for each row execute function merchant_order_operation_guard();
      create trigger merchant_shipping_install_truncate before truncate on merchant_shipping_install for each statement execute function merchant_order_operation_guard();
      alter table merchant_partial_dispatch drop constraint merchant_partial_dispatch_order_id_fkey;
      alter table merchant_partial_dispatch add constraint merchant_partial_dispatch_native_order_fkey foreign key(order_id) references "order"(id);
    `);
  }
  override async down(): Promise<void> {
    this
      .addSql(`lock table merchant_conventional_shipping,merchant_partial_dispatch in access exclusive mode;
      do $$ begin if exists(select 1 from merchant_conventional_shipping) or exists(select 1 from merchant_shipping_install) then raise exception 'Shipping enrollment/install history prevents downgrade';end if;end $$;
      alter table merchant_partial_dispatch drop constraint merchant_partial_dispatch_native_order_fkey;
      alter table merchant_partial_dispatch add constraint merchant_partial_dispatch_order_id_fkey foreign key(order_id) references gateway_admission_accounting(order_id);
      drop table merchant_conventional_shipping;drop table merchant_shipping_install;drop function merchant_conventional_shipping_uninstalled();`);
  }
}
