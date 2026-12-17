import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261218120100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
 create table merchant_gateway_verification(id text primary key,installation_id text not null,gateway text not null,environment text not null check(environment='test'),credential_version_id text not null,actor_id text not null,result text not null check(result in ('read_confirmed','read_rejected','unavailable')),created_at timestamptz not null default clock_timestamp(),foreign key(credential_version_id,gateway,environment) references merchant_gateway_version(id,gateway,environment));
 create table merchant_payment_selection(installation_id text primary key,revision integer not null default 0 check(revision>=0),state text not null default 'disabled' check(state in ('disabled','enabled')),gateway text null,environment text not null default 'test' check(environment='test'),credential_version_id text null,verification_id text null references merchant_gateway_verification(id),updated_at timestamptz not null default clock_timestamp(),foreign key(credential_version_id,gateway,environment) references merchant_gateway_version(id,gateway,environment),check(state='disabled' or (gateway is not null and credential_version_id is not null and verification_id is not null)));
 create table merchant_payment_selection_audit(id bigint generated always as identity primary key,installation_id text not null,revision integer not null,actor_id text not null,operation text not null check(operation in ('enabled','disabled')),gateway text null,credential_version_id text null,created_at timestamptz not null default clock_timestamp(),unique(installation_id,revision));
 create table merchant_payment_session(session_id text primary key check(session_id ~ '^payses_[A-Za-z0-9]+$'),installation_id text not null,selection_revision integer not null,gateway text not null,environment text not null check(environment='test'),credential_version_id text not null,vault_key_id text not null,amount_minor text not null check(amount_minor ~ '^[1-9][0-9]*$'),currency text not null,configuration jsonb not null,created_at timestamptz not null default clock_timestamp(),foreign key(credential_version_id,gateway,environment) references merchant_gateway_version(id,gateway,environment));
 create index merchant_gateway_verification_latest on merchant_gateway_verification(installation_id,gateway,credential_version_id,created_at desc);
 create trigger merchant_gateway_verification_immutable before update or delete on merchant_gateway_verification for each row execute function merchant_gateway_history_immutable();
 create trigger merchant_gateway_verification_no_truncate before truncate on merchant_gateway_verification for each statement execute function merchant_gateway_history_immutable();
 create trigger merchant_payment_session_immutable before update or delete on merchant_payment_session for each row execute function merchant_gateway_history_immutable();
 create trigger merchant_payment_session_no_truncate before truncate on merchant_payment_session for each statement execute function merchant_gateway_history_immutable();
 create trigger merchant_payment_selection_audit_immutable before update or delete on merchant_payment_selection_audit for each row execute function merchant_gateway_history_immutable();
 create trigger merchant_payment_selection_audit_no_truncate before truncate on merchant_payment_selection_audit for each statement execute function merchant_gateway_history_immutable();
 `);
  }
  override async down(): Promise<void> {
    this
      .addSql(`lock table merchant_gateway_verification,merchant_payment_selection,merchant_payment_session,merchant_payment_selection_audit in access exclusive mode;
 do $$ begin if exists(select 1 from merchant_payment_session) or exists(select 1 from merchant_gateway_verification) or exists(select 1 from merchant_payment_selection_audit) then raise exception 'Cannot downgrade: merchant checkout history exists';end if;end $$;
 drop table merchant_payment_session;drop table merchant_payment_selection_audit;drop table merchant_payment_selection;drop table merchant_gateway_verification;`);
  }
}
