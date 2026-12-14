import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261214105652 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table if exists "gateway_payment_binding" drop constraint if exists "gateway_payment_binding_payment_key_unique";`,
    );
    this.addSql(
      `alter table if exists "gateway_notification" drop constraint if exists "gateway_notification_event_key_unique";`,
    );
    this.addSql(
      `create table if not exists "gateway_notification" ("id" text not null, "event_key" text not null, "binding_id" text not null, "attempt_id" text not null, "payment_status" text not null, "price_amount" text not null, "price_currency" text not null, "pay_currency" text not null, "payload_hash" text not null, "state" text check ("state" in ('pending', 'verified', 'needs_review')) not null default 'pending', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "gateway_notification_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_gateway_notification_event_key_unique" ON "gateway_notification" ("event_key") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_gateway_notification_binding_id" ON "gateway_notification" ("binding_id") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_gateway_notification_attempt_id" ON "gateway_notification" ("attempt_id") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_gateway_notification_deleted_at" ON "gateway_notification" ("deleted_at") WHERE deleted_at IS NULL;`,
    );

    this.addSql(
      `create table if not exists "gateway_payment_binding" ("id" text not null, "payment_key" text not null, "attempt_id" text not null, "payment_id" text not null, "account_hash" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "gateway_payment_binding_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_gateway_payment_binding_payment_key_unique" ON "gateway_payment_binding" ("payment_key") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_gateway_payment_binding_attempt_id" ON "gateway_payment_binding" ("attempt_id") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_gateway_payment_binding_deleted_at" ON "gateway_payment_binding" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_gateway_binding_payment_history" ON "gateway_payment_binding" ("payment_key");`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_gateway_notification_history" ON "gateway_notification" ("event_key");`,
    );
    this.addSql(
      `ALTER TABLE "gateway_payment_binding" ADD CONSTRAINT "FK_gateway_binding_attempt" FOREIGN KEY ("attempt_id") REFERENCES "gateway_attempt" ("id") ON DELETE RESTRICT;`,
    );
    this.addSql(
      `ALTER TABLE "gateway_notification" ADD CONSTRAINT "FK_gateway_notification_attempt" FOREIGN KEY ("attempt_id") REFERENCES "gateway_attempt" ("id") ON DELETE RESTRICT;`,
    );
    this.addSql(
      `ALTER TABLE "gateway_notification" ADD CONSTRAINT "FK_gateway_notification_binding" FOREIGN KEY ("binding_id") REFERENCES "gateway_payment_binding" ("id") ON DELETE RESTRICT;`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "gateway_notification" cascade;`);

    this.addSql(`drop table if exists "gateway_payment_binding" cascade;`);
  }
}
