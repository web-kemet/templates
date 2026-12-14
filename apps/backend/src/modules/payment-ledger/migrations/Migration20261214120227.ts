import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261214120227 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table if exists "gateway_checkout" drop constraint if exists "gateway_checkout_cart_id_unique";`,
    );
    this.addSql(
      `create table if not exists "gateway_checkout" ("id" text not null, "cart_id" text not null, "snapshot_hash" text not null, "provider_id" text not null, "state" text check ("state" in ('creating', 'ready', 'needs_review')) not null default 'creating', "session_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "gateway_checkout_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_gateway_checkout_cart_id_unique" ON "gateway_checkout" ("cart_id") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_gateway_checkout_deleted_at" ON "gateway_checkout" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_gateway_checkout_cart_history" ON "gateway_checkout" ("cart_id");`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "gateway_checkout" cascade;`);
  }
}
