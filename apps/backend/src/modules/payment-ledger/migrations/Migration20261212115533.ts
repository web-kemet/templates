import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261212115533 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table if exists "payment_webhook_event" drop constraint if exists "payment_webhook_event_event_id_unique";`,
    );
    this.addSql(
      `alter table if exists "payment_ownership" drop constraint if exists "payment_ownership_intent_id_unique";`,
    );
    this.addSql(
      `alter table if exists "payment_ownership" drop constraint if exists "payment_ownership_payment_id_unique";`,
    );
    this.addSql(
      `alter table if exists "payment_ownership" drop constraint if exists "payment_ownership_session_id_unique";`,
    );
    this.addSql(
      `create table if not exists "payment_ownership" ("id" text not null, "session_id" text not null, "payment_id" text not null, "intent_id" text not null, "account_hash" text not null, "mode" text check ("mode" in ('test', 'live')) not null, "amount_minor" text not null, "currency" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "payment_ownership_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_payment_ownership_session_id_unique" ON "payment_ownership" ("session_id") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_payment_ownership_payment_id_unique" ON "payment_ownership" ("payment_id") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_payment_ownership_intent_id_unique" ON "payment_ownership" ("intent_id") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_payment_ownership_deleted_at" ON "payment_ownership" ("deleted_at") WHERE deleted_at IS NULL;`,
    );

    this.addSql(
      `create table if not exists "payment_webhook_event" ("id" text not null, "event_id" text not null, "ownership_id" text not null, "fingerprint" text not null, "event_type" text not null, "payment_status" text not null, "state" text check ("state" in ('pending', 'processed', 'needs_review')) not null default 'pending', "processed_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "payment_webhook_event_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_payment_webhook_event_event_id_unique" ON "payment_webhook_event" ("event_id") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_payment_webhook_event_ownership_id" ON "payment_webhook_event" ("ownership_id") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_payment_webhook_event_deleted_at" ON "payment_webhook_event" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
    // Financial identifiers remain reserved even after accidental soft deletion.
    // These full-history indexes intentionally supplement Medusa's partial indexes.
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_payment_owner_session_history" ON "payment_ownership" ("session_id");`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_payment_owner_payment_history" ON "payment_ownership" ("payment_id");`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_payment_owner_intent_history" ON "payment_ownership" ("intent_id");`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_payment_event_history" ON "payment_webhook_event" ("event_id");`,
    );
    this.addSql(
      `ALTER TABLE "payment_webhook_event" ADD CONSTRAINT "FK_payment_event_owner" FOREIGN KEY ("ownership_id") REFERENCES "payment_ownership" ("id") ON DELETE RESTRICT;`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "payment_ownership" cascade;`);

    this.addSql(`drop table if exists "payment_webhook_event" cascade;`);
  }
}
