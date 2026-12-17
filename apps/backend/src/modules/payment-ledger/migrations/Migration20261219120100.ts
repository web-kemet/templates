import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261219120100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
    create table merchant_order_refund(
      id text primary key,order_id text not null unique,
      actor_id text not null,kind text not null check(kind in ('refund','cancel')),command_id text not null,revision text not null,
      provider_id text not null,session_id text not null,credential_version_id text not null,
      amount numeric not null check(amount>0),currency_code text not null,payment_data_hash text not null,baseline jsonb not null,
      created_at timestamptz not null default clock_timestamp());
    create table merchant_order_refund_dispatch(id text primary key references merchant_order_refund(id),created_at timestamptz not null default clock_timestamp());
    create table merchant_order_refund_observation(id bigint generated always as identity primary key,refund_id text not null references merchant_order_refund(id),
      state text not null check(state in ('unknown','pending','review_required','succeeded')),remote_reference text,created_at timestamptz not null default clock_timestamp());
    create table merchant_order_refund_confirmation(id text primary key references merchant_order_refund(id),remote_reference text not null,created_at timestamptz not null default clock_timestamp());
    create table merchant_order_refund_effect(id text primary key references merchant_order_refund_confirmation(id),order_id text not null unique,
      created_at timestamptz not null,transaction_id bigint not null,effect jsonb not null);
    create function gateway_refund_uninstalled() returns trigger language plpgsql as $$ begin raise exception 'Refund lifecycle guards not installed';end $$;
    create trigger merchant_order_refund_begin before insert on merchant_order_refund for each row execute function gateway_refund_uninstalled();
    create trigger merchant_order_refund_effect_begin before insert on merchant_order_refund_effect for each row execute function gateway_refund_uninstalled();
  `);
    for (const table of [
      "merchant_order_refund",
      "merchant_order_refund_dispatch",
      "merchant_order_refund_observation",
      "merchant_order_refund_confirmation",
      "merchant_order_refund_effect",
    ])
      this.addSql(
        `create trigger ${table}_immutable before update or delete on ${table} for each row execute function merchant_order_operation_guard();create trigger ${table}_truncate before truncate on ${table} for each statement execute function merchant_order_operation_guard();`,
      );
  }
  override async down(): Promise<void> {
    this.addSql(
      `lock table merchant_order_refund in access exclusive mode;do $$ begin if exists(select 1 from merchant_order_refund) then raise exception 'Refund history exists';end if;end $$;drop table merchant_order_refund_effect,merchant_order_refund_confirmation,merchant_order_refund_observation,merchant_order_refund_dispatch,merchant_order_refund;drop function gateway_refund_uninstalled();`,
    );
  }
}
