import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261216074950 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "merchant_session_fence" ("id" text not null, "invalid_before" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "merchant_session_fence_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_merchant_session_fence_deleted_at" ON "merchant_session_fence" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(
      `lock table "merchant_session_fence" in access exclusive mode;`,
    );
    this.addSql(
      `do $$ begin if exists (select 1 from "merchant_session_fence") then raise exception 'Cannot downgrade: session revocation evidence exists; rotate JWT/session secrets under approved stopped-writer procedure first'; end if; end $$;`,
    );
    this.addSql(`drop table "merchant_session_fence";`);
  }
}
