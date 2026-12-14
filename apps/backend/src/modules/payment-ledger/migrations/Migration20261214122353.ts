import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261214122353 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table if exists "gateway_completion" drop constraint if exists "gateway_completion_order_id_unique";`,
    );
    this.addSql(
      `alter table if exists "gateway_completion" drop constraint if exists "gateway_completion_session_id_unique";`,
    );
    this.addSql(
      `alter table if exists "gateway_completion" drop constraint if exists "gateway_completion_cart_id_unique";`,
    );
    this.addSql(
      `create table if not exists "gateway_completion" ("id" text not null, "cart_id" text not null, "session_id" text not null, "state" text check ("state" in ('completing', 'finished', 'needs_review')) not null default 'completing', "order_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "gateway_completion_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_gateway_completion_cart_id_unique" ON "gateway_completion" ("cart_id") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_gateway_completion_session_id_unique" ON "gateway_completion" ("session_id") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_gateway_completion_order_id_unique" ON "gateway_completion" ("order_id") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_gateway_completion_deleted_at" ON "gateway_completion" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_gateway_completion_cart_history" ON "gateway_completion" ("cart_id");`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_gateway_completion_session_history" ON "gateway_completion" ("session_id");`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_gateway_completion_order_history" ON "gateway_completion" ("order_id");`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "gateway_completion" cascade;`);
  }
}
