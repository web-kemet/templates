import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Conventional gateway drafts only. NOWPayments retains its existing obligation-aware store. */
export class Migration20261218110100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table merchant_gateway_version(
      id text primary key check(id ~ '^gcv_[a-f0-9]{32}$'),
      gateway text not null check(gateway in ('stripe','iyzico','moyasar')),
      environment text not null check(environment in ('test','live')),
      installation_id text not null,key_id text not null,sealed_credentials jsonb not null,
      actor_id text not null,created_at timestamptz not null default clock_timestamp(),
      unique(id,gateway,environment)
    );
    create table merchant_gateway_draft(
      gateway text not null check(gateway in ('stripe','iyzico','moyasar')),
      environment text not null check(environment in ('test','live')),
      revision integer not null default 0 check(revision>=0),
      state text not null default 'disabled' check(state in ('disabled','configured')),
      credential_version_id text,
      updated_at timestamptz not null default clock_timestamp(),
      primary key(gateway,environment),
      foreign key(credential_version_id,gateway,environment) references merchant_gateway_version(id,gateway,environment) on delete restrict,
      check(state='disabled' or credential_version_id is not null)
    );
    create table merchant_gateway_audit(
      id bigint generated always as identity primary key,
      gateway text not null,environment text not null,
      revision integer not null check(revision>0),actor_id text not null,
      operation text not null check(operation in ('draft_saved','draft_disabled')),
      credential_version_id text not null,
      created_at timestamptz not null default clock_timestamp(),
      unique(gateway,environment,revision),
      foreign key(credential_version_id,gateway,environment) references merchant_gateway_version(id,gateway,environment) on delete restrict
    );
    create function merchant_gateway_history_immutable() returns trigger language plpgsql as $$ begin raise exception 'Merchant gateway history is append-only'; end $$;
    create trigger merchant_gateway_version_immutable before update or delete on merchant_gateway_version for each row execute function merchant_gateway_history_immutable();
    create trigger merchant_gateway_version_no_truncate before truncate on merchant_gateway_version for each statement execute function merchant_gateway_history_immutable();
    create trigger merchant_gateway_audit_immutable before update or delete on merchant_gateway_audit for each row execute function merchant_gateway_history_immutable();
    create trigger merchant_gateway_audit_no_truncate before truncate on merchant_gateway_audit for each statement execute function merchant_gateway_history_immutable();`);
  }
  override async down(): Promise<void> {
    this
      .addSql(`lock table merchant_gateway_draft,merchant_gateway_version,merchant_gateway_audit in access exclusive mode;
    do $$ begin if exists(select 1 from merchant_gateway_version) or exists(select 1 from merchant_gateway_audit) then raise exception 'Cannot downgrade: merchant gateway history exists'; end if;end $$;
    drop table merchant_gateway_draft;drop table merchant_gateway_audit;drop table merchant_gateway_version;drop function merchant_gateway_history_immutable();`);
  }
}
