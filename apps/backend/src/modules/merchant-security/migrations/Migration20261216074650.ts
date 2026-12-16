import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261216074650 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "merchant_email_limit" ("id" text not null, "count" integer not null default 0, "last_at" timestamptz not null, "expires_at" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "merchant_email_limit_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_merchant_email_limit_deleted_at" ON "merchant_email_limit" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "merchant_email_limit" cascade;`);
  }
}
