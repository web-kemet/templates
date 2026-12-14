import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261214104529 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table if exists "gateway_attempt" drop constraint if exists "gateway_attempt_invoice_key_unique";`,
    );
    this.addSql(
      `alter table if exists "gateway_attempt" drop constraint if exists "gateway_attempt_reference_unique";`,
    );
    this.addSql(
      `alter table if exists "gateway_attempt" drop constraint if exists "gateway_attempt_session_key_unique";`,
    );
    this.addSql(
      `create table if not exists "gateway_attempt" ("id" text not null, "session_key" text not null, "provider" text check ("provider" in ('nowpayments')) not null, "account_hash" text not null, "session_id" text not null, "request_hash" text not null, "reference" text not null, "amount_minor" text not null, "currency" text not null, "pay_currency" text not null, "state" text check ("state" in ('creating', 'ready', 'needs_review')) not null default 'creating', "invoice_key" text null, "invoice_id" text null, "checkout_url" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "gateway_attempt_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_gateway_attempt_session_key_unique" ON "gateway_attempt" ("session_key") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_gateway_attempt_reference_unique" ON "gateway_attempt" ("reference") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_gateway_attempt_invoice_key_unique" ON "gateway_attempt" ("invoice_key") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_gateway_attempt_deleted_at" ON "gateway_attempt" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
    // Retain reservations across accidental soft deletion; never reuse financial IDs.
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_gateway_attempt_session_history" ON "gateway_attempt" ("session_key");`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_gateway_attempt_reference_history" ON "gateway_attempt" ("reference");`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_gateway_attempt_invoice_history" ON "gateway_attempt" ("invoice_key");`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "gateway_attempt" cascade;`);
  }
}
