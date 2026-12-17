import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Effects are authorized only by the explicit native-schema guard installer. */
export class Migration20261219110100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table merchant_order_dispatch(
      id text primary key,order_id text not null unique references gateway_admission_accounting(order_id),
      actor_id text not null,command_id text not null,revision text not null,
      created_at timestamptz not null,transaction_id bigint not null,effect jsonb not null,
      unique(order_id,command_id));
      create table merchant_order_stock_effect(dispatch_id text not null references merchant_order_dispatch(id),level_id text not null,primary key(dispatch_id,level_id));
      create trigger merchant_order_dispatch_immutable before update or delete on merchant_order_dispatch for each row execute function merchant_order_operation_guard();
      create trigger merchant_order_dispatch_truncate before truncate on merchant_order_dispatch for each statement execute function merchant_order_operation_guard();
      create trigger merchant_order_stock_effect_immutable before update or delete on merchant_order_stock_effect for each row execute function merchant_order_operation_guard();
      create trigger merchant_order_stock_effect_truncate before truncate on merchant_order_stock_effect for each statement execute function merchant_order_operation_guard();
      create function merchant_order_dispatch_uninstalled() returns trigger language plpgsql as $$ begin raise exception 'Manual dispatch guards not installed';end $$;
      create trigger merchant_order_dispatch_begin before insert on merchant_order_dispatch for each row execute function merchant_order_dispatch_uninstalled();
    `);
  }
  override async down(): Promise<void> {
    this
      .addSql(`lock table merchant_order_dispatch,merchant_order_stock_effect in access exclusive mode;
      do $$ begin if exists(select 1 from merchant_order_dispatch) then raise exception 'Dispatch history exists';end if;end $$;
      drop table merchant_order_stock_effect;drop table merchant_order_dispatch;drop function merchant_order_dispatch_uninstalled();`);
  }
}
