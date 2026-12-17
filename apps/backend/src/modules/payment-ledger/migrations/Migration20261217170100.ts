import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261217170100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table gateway_invoice_configuration(
      session_id text primary key check(session_id ~ '^payses_[A-Za-z0-9]+$'),
      installation_id text not null,credential_version_id text not null,
      issuance_revision integer not null check(issuance_revision>0),
      vault_key_id text not null,
      account_hash text not null check(account_hash ~ '^[a-f0-9]{64}$'),
      configuration_hash text not null check(configuration_hash ~ '^[a-f0-9]{64}$'),
      configuration jsonb not null,sealed_binding_secret jsonb not null,
      amount_minor text not null check(amount_minor ~ '^[1-9][0-9]*$'),currency text not null,
      created_at timestamptz not null default clock_timestamp()
    );
    create table gateway_invoice_drain_audit(
      id bigint generated always as identity primary key,actor_id text not null,
      operation text not null check(operation in ('drain_started','drain_finished')),
      revision integer not null,credential_version_id text not null,
      created_at timestamptz not null default clock_timestamp()
    );
    create function gateway_invoice_configuration_immutable() returns trigger language plpgsql as $$ begin raise exception 'Invoice configuration history is append-only'; end $$;
    create trigger gateway_invoice_configuration_immutable before update or delete on gateway_invoice_configuration for each row execute function gateway_invoice_configuration_immutable();
    create trigger gateway_invoice_configuration_truncate before truncate on gateway_invoice_configuration for each statement execute function gateway_invoice_configuration_immutable();
    create trigger gateway_invoice_drain_immutable before update or delete on gateway_invoice_drain_audit for each row execute function gateway_invoice_configuration_immutable();
    create trigger gateway_invoice_drain_truncate before truncate on gateway_invoice_drain_audit for each statement execute function gateway_invoice_configuration_immutable();`);
  }
  override async down(): Promise<void> {
    this
      .addSql(`lock table gateway_invoice_configuration,gateway_invoice_drain_audit in access exclusive mode;
    do $$ begin if exists(select 1 from gateway_invoice_configuration) or exists(select 1 from gateway_invoice_drain_audit) then raise exception 'Cannot downgrade: invoice configuration history exists';end if;end $$;
    drop table gateway_invoice_drain_audit;drop table gateway_invoice_configuration;drop function gateway_invoice_configuration_immutable();`);
  }
}
