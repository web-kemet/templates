import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261214120801 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table if exists "gateway_write_barrier" drop constraint if exists "gateway_write_barrier_slot_unique";`,
    );
    this.addSql(
      `create table if not exists "gateway_write_barrier" ("id" text not null, "slot" text null, "state" text check ("state" in ('active', 'finished', 'uncertain')) not null default 'active', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "gateway_write_barrier_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_gateway_write_barrier_slot_unique" ON "gateway_write_barrier" ("slot") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_gateway_write_barrier_deleted_at" ON "gateway_write_barrier" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
    // Soft-deleting an occupied barrier must not permit a second writer.
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_gateway_write_barrier_slot_history" ON "gateway_write_barrier" ("slot");`,
    );
    this.addSql(
      `alter table "gateway_write_barrier" add constraint "gateway_write_barrier_state_slot_check" check ((state = 'finished' and slot is null) or (state in ('active', 'uncertain') and slot = 'store-write-v1'));`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "gateway_write_barrier" cascade;`);
  }
}
