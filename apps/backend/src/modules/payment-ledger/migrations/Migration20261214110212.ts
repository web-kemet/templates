import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261214110212 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table if exists "gateway_observation" drop constraint if exists "gateway_observation_observation_key_unique";`,
    );
    this.addSql(
      `create table if not exists "gateway_observation" ("id" text not null, "observation_key" text not null, "notification_id" text not null, "binding_id" text not null, "payment_status" text not null, "verified_at" timestamptz not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "gateway_observation_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_gateway_observation_observation_key_unique" ON "gateway_observation" ("observation_key") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_gateway_observation_notification_id" ON "gateway_observation" ("notification_id") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_gateway_observation_binding_id" ON "gateway_observation" ("binding_id") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_gateway_observation_deleted_at" ON "gateway_observation" ("deleted_at") WHERE deleted_at IS NULL;`,
    );

    this.addSql(
      `alter table if exists "gateway_notification" add column if not exists "attempts" integer not null default 0, add column if not exists "next_attempt_at" timestamptz null, add column if not exists "last_code" text null;`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_gateway_observation_history" ON "gateway_observation" ("observation_key");`,
    );
    this.addSql(
      `ALTER TABLE "gateway_observation" ADD CONSTRAINT "FK_gateway_observation_notification" FOREIGN KEY ("notification_id") REFERENCES "gateway_notification" ("id") ON DELETE RESTRICT;`,
    );
    this.addSql(
      `ALTER TABLE "gateway_observation" ADD CONSTRAINT "FK_gateway_observation_binding" FOREIGN KEY ("binding_id") REFERENCES "gateway_payment_binding" ("id") ON DELETE RESTRICT;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_gateway_notification_pending_due" ON "gateway_notification" ("next_attempt_at", "created_at") WHERE deleted_at IS NULL AND state = 'pending';`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "gateway_observation" cascade;`);

    this.addSql(
      `alter table if exists "gateway_notification" drop column if exists "attempts", drop column if exists "next_attempt_at", drop column if exists "last_code";`,
    );
  }
}
