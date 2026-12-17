import { Migration } from "@medusajs/framework/mikro-orm/migrations";

/** Journal only; no native order/cart trigger or runtime activation is installed. */
export class Migration20261217100100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table gateway_order_admission (
      id text primary key check(id ~ '^goa_[a-f0-9]{64}$'),
      cart_id text not null unique,
      session_id text not null unique,
      attempt_id text not null unique references gateway_attempt(id) on delete restrict,
      payment_key text not null unique references gateway_payment_binding(payment_key) on delete restrict,
      credential_version_id text not null,
      connection_revision integer not null check(connection_revision>0),
      quote_hash text not null check(quote_hash ~ '^[a-f0-9]{64}$'),
      quote jsonb not null check(jsonb_typeof(quote)='object'),
      connection_evidence jsonb not null check(jsonb_typeof(connection_evidence)='object'),
      settlement_evidence jsonb not null check(jsonb_typeof(settlement_evidence)='object'),
      state text not null default 'reserved' check(state='reserved'),
      created_at timestamptz not null default clock_timestamp()
    );`);
    // No FK across optional modules: connection/credential version is checked by the
    // transaction validator, with its selected metadata retained immutably here.
    this.addSql(
      `create function gateway_order_admission_immutable() returns trigger language plpgsql as $$ begin raise exception 'Order admission journal is append-only'; end $$;`,
    );
    this.addSql(
      `create trigger gateway_order_admission_immutable before update or delete on gateway_order_admission for each row execute function gateway_order_admission_immutable();`,
    );
    this.addSql(
      `create trigger gateway_order_admission_no_truncate before truncate on gateway_order_admission for each statement execute function gateway_order_admission_immutable();`,
    );
  }
  override async down(): Promise<void> {
    this.addSql(`lock table gateway_order_admission in access exclusive mode;`);
    this.addSql(
      `do $$ begin if exists(select 1 from gateway_order_admission) then raise exception 'Cannot downgrade: order admission evidence exists'; end if; end $$;`,
    );
    this.addSql(
      `drop table gateway_order_admission; drop function gateway_order_admission_immutable();`,
    );
  }
}
