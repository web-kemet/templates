import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261214134409 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "gateway_maintenance_audit" ("id" text not null, "operation" text check ("operation" in ('recovery_assessment', 'retention_plan', 'retention_apply', 'recorded_barrier_release')) not null, "actor_id" text not null, "incident_reference" text not null, "subject_hash" text not null, "revision_hash" text not null, "affected_count" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "gateway_maintenance_audit_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_gateway_maintenance_audit_deleted_at" ON "gateway_maintenance_audit" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `create function "gateway_maintenance_audit_immutable"() returns trigger language plpgsql as $$ begin raise exception 'Checkout maintenance audit is append-only'; end $$;`,
    );
    this.addSql(
      `create trigger "gateway_maintenance_audit_immutable" before update or delete on "gateway_maintenance_audit" for each row execute function "gateway_maintenance_audit_immutable"();`,
    );
    this.addSql(
      `create trigger "gateway_maintenance_audit_no_truncate" before truncate on "gateway_maintenance_audit" for each statement execute function "gateway_maintenance_audit_immutable"();`,
    );
  }

  override async down(): Promise<void> {
    // Never erase operational evidence on rollback. Restore an approved compatible backup instead.
    this.addSql(
      `lock table "gateway_maintenance_audit" in access exclusive mode;`,
    );
    this.addSql(
      `do $$ begin if exists (select 1 from "gateway_maintenance_audit") then raise exception 'Cannot downgrade: maintenance audit evidence exists'; end if; end $$;`,
    );
    this.addSql(`drop table "gateway_maintenance_audit";`);
    this.addSql(
      `drop function if exists "gateway_maintenance_audit_immutable"();`,
    );
  }
}
