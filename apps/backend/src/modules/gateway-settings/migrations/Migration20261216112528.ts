import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261216112528 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table if not exists "gateway_connection" ("id" text not null, "revision" integer not null default 0, "state" text check ("state" in ('disabled', 'configured', 'ready', 'enabled', 'draining')) not null default 'disabled', "credential_version_id" text null, "stepup_window" timestamptz null, "stepup_last_at" timestamptz null, "stepup_attempts" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "gateway_connection_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_gateway_connection_deleted_at" ON "gateway_connection" ("deleted_at") WHERE deleted_at IS NULL;`,
    );

    this.addSql(
      `create table if not exists "gateway_connection_audit" ("id" text not null, "actor_id" text not null, "operation" text check ("operation" in ('draft_saved')) not null, "revision" integer not null, "credential_version_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "gateway_connection_audit_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_gateway_connection_audit_deleted_at" ON "gateway_connection_audit" ("deleted_at") WHERE deleted_at IS NULL;`,
    );

    this.addSql(
      `create table if not exists "gateway_credential_version" ("id" text not null, "installation_id" text not null, "gateway" text check ("gateway" in ('nowpayments')) not null, "key_id" text not null, "sealed_api_key" jsonb not null, "sealed_ipn_secret" jsonb not null, "actor_id" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "gateway_credential_version_pkey" primary key ("id"));`,
    );
    this.addSql(
      `CREATE INDEX IF NOT EXISTS "IDX_gateway_credential_version_deleted_at" ON "gateway_credential_version" ("deleted_at") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `alter table "gateway_connection" add constraint "gateway_connection_credential_fk" foreign key ("credential_version_id") references "gateway_credential_version" ("id") on delete restrict;`,
    );
    this.addSql(
      `alter table "gateway_connection_audit" add constraint "gateway_connection_audit_credential_fk" foreign key ("credential_version_id") references "gateway_credential_version" ("id") on delete restrict;`,
    );
    this.addSql(
      `create function "gateway_settings_evidence_immutable"() returns trigger language plpgsql as $$ begin raise exception 'Gateway credential/audit evidence is append-only'; end $$;`,
    );
    for (const table of [
      "gateway_credential_version",
      "gateway_connection_audit",
    ]) {
      this.addSql(
        `create trigger "${table}_immutable" before update or delete on "${table}" for each row execute function "gateway_settings_evidence_immutable"();`,
      );
      this.addSql(
        `create trigger "${table}_no_truncate" before truncate on "${table}" for each statement execute function "gateway_settings_evidence_immutable"();`,
      );
    }
  }

  override async down(): Promise<void> {
    this.addSql(
      `lock table "gateway_connection", "gateway_credential_version", "gateway_connection_audit" in access exclusive mode;`,
    );
    this.addSql(
      `do $$ begin if exists (select 1 from "gateway_credential_version") or exists (select 1 from "gateway_connection_audit") then raise exception 'Cannot downgrade: credential version or audit evidence exists'; end if; end $$;`,
    );
    this.addSql(`drop table "gateway_connection";`);
    this.addSql(`drop table "gateway_connection_audit";`);
    this.addSql(`drop table "gateway_credential_version";`);
    this.addSql(`drop function "gateway_settings_evidence_immutable"();`);
  }
}
