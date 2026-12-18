import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** The explicit native-schema installer, never a feature flag alone, authorizes effects. */
export class Migration20261219210100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table merchant_partial_dispatch (
      sequence bigint generated always as identity unique, id text primary key,
      order_id text not null references gateway_admission_accounting(order_id),
      actor_id text not null,command_id text not null,revision text not null,selection jsonb not null,
      created_at timestamptz not null,transaction_id bigint not null,effect jsonb not null,
      unique(order_id,command_id));
      create table merchant_partial_stock_effect(dispatch_id text not null references merchant_partial_dispatch(id),level_id text not null,primary key(dispatch_id,level_id));
      create trigger merchant_partial_dispatch_immutable before update or delete on merchant_partial_dispatch for each row execute function merchant_order_operation_guard();
      create trigger merchant_partial_dispatch_truncate before truncate on merchant_partial_dispatch for each statement execute function merchant_order_operation_guard();
      create trigger merchant_partial_stock_effect_immutable before update or delete on merchant_partial_stock_effect for each row execute function merchant_order_operation_guard();
      create trigger merchant_partial_stock_effect_truncate before truncate on merchant_partial_stock_effect for each statement execute function merchant_order_operation_guard();
      create function merchant_partial_dispatch_uninstalled() returns trigger language plpgsql as $$ begin raise exception 'Partial dispatch guards not installed';end $$;
      create trigger merchant_partial_dispatch_begin before insert on merchant_partial_dispatch for each row execute function merchant_partial_dispatch_uninstalled();`);
  }
  override async down(): Promise<void> {
    this.addSql(`lock table merchant_partial_dispatch in access exclusive mode;
      do $$ begin if exists(select 1 from merchant_partial_dispatch) then raise exception 'Partial dispatch history exists';end if;end $$;
      drop table merchant_partial_stock_effect;drop table merchant_partial_dispatch;drop function merchant_partial_dispatch_uninstalled();`);
  }
}
