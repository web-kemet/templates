import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261224020100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table moyasar_webhook_challenge(installation_id text not null,event_id text not null,webhook_id text not null,credential_version_id text not null references merchant_gateway_version(id),sealed_code jsonb not null,created_at timestamptz not null,expires_at timestamptz not null,received_at timestamptz not null default now(),primary key(installation_id,event_id));create index moyasar_challenge_expiry on moyasar_webhook_challenge(expires_at);create index moyasar_challenge_latest on moyasar_webhook_challenge(installation_id,credential_version_id,created_at desc);`,
    );
  }
  override async down(): Promise<void> {
    this.addSql(
      `lock table moyasar_webhook_challenge in access exclusive mode;do $$ begin if exists(select 1 from moyasar_webhook_challenge) then raise exception 'Challenge evidence exists; reviewed retention required';end if;end $$;drop table moyasar_webhook_challenge;`,
    );
  }
}
