import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Manual delivery is disabled until the exact native-schema guards are installed. */
export class Migration20261219200100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table merchant_order_delivery (
      id text primary key, order_id text not null unique, actor_id text not null,
      command_id text not null, revision text not null, created_at timestamptz not null,
      effect jsonb not null, unique(order_id,command_id));
      create trigger merchant_order_delivery_immutable before update or delete on merchant_order_delivery for each row execute function merchant_order_operation_guard();
      create trigger merchant_order_delivery_truncate before truncate on merchant_order_delivery for each statement execute function merchant_order_operation_guard();
      create function merchant_order_delivery_uninstalled() returns trigger language plpgsql as $$ begin raise exception 'Delivery guards not installed';end $$;
      create trigger merchant_order_delivery_begin before insert on merchant_order_delivery for each row execute function merchant_order_delivery_uninstalled();`);
  }
  override async down(): Promise<void> {
    this.addSql(`lock table merchant_order_delivery in access exclusive mode;
      do $$ begin if exists(select 1 from merchant_order_delivery) then raise exception 'Delivery history exists';end if;end $$;
      drop table merchant_order_delivery;drop function merchant_order_delivery_uninstalled();`);
  }
}
