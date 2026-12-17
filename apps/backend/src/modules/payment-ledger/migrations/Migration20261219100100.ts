import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Review intake only. Does NOT authorize native money or inventory mutations. */
export class Migration20261219100100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      create table merchant_order_operation (
        id text primary key,
        order_id text not null references gateway_admission_accounting(order_id),
        actor_id text not null,
        kind text not null check(kind in ('fulfill','cancel','refund')),
        revision text not null,
        command_id text not null,
        state text not null check(state='review_required'),
        result_code text not null check(result_code='lifecycle_execution_not_enabled'),
        created_at timestamptz not null default clock_timestamp(),
        unique(order_id,command_id), unique(order_id,kind)
      );
      create function merchant_order_operation_guard() returns trigger language plpgsql as $$
      begin raise exception 'Order operation intake is append-only'; end $$;
      create trigger merchant_order_operation_immutable before update or delete on merchant_order_operation for each row execute function merchant_order_operation_guard();
      create trigger merchant_order_operation_truncate before truncate on merchant_order_operation for each statement execute function merchant_order_operation_guard();
    `);
  }
  override async down(): Promise<void> {
    this.addSql(`lock table merchant_order_operation in access exclusive mode;
      do $$ begin if exists(select 1 from merchant_order_operation) then raise exception 'Cannot downgrade: order operation history exists';end if;end $$;
      drop table merchant_order_operation;drop function merchant_order_operation_guard();`);
  }
}
