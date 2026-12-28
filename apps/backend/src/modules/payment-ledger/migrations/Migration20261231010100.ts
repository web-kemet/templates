import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Separate production history. Simulation credentials and invoice reservations cannot enter it. */
export class Migration20261231010100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
 create table saudi_production_identity(
  version text primary key check(version ~ '^zpc_[a-f0-9]{32}$'),installation_id text not null,
  actor_id text not null,identity jsonb not null,seller jsonb not null,csr text not null,
  sealed_key jsonb not null,created_at timestamptz not null default clock_timestamp());
 create table saudi_production_credential(
  version text primary key references saudi_production_identity(version),certificate_chain jsonb not null,
  sealed_token jsonb not null,sealed_secret jsonb not null,fingerprint text not null,
  actor_id text not null,created_at timestamptz not null default clock_timestamp());
 create table saudi_production_control(
  sequence bigint generated always as identity primary key,installation_id text not null,
  version text not null references saudi_production_credential(version),enabled boolean not null,
  actor_id text not null,created_at timestamptz not null default clock_timestamp());
 create index saudi_production_control_read on saudi_production_control(installation_id,sequence desc);
 create table saudi_production_invoice(
  id text primary key check(id ~ '^spi_[a-f0-9]{64}$'),source_id text not null unique references saudi_order_document(id),
  installation_id text not null,credential_version text not null references saudi_production_credential(version),
  counter bigint not null check(counter>0 and counter<1000000000000000),number text not null,uuid uuid not null unique,
  previous_hash text not null,invoice_hash text not null check(invoice_hash ~ '^[A-Za-z0-9+/]{43}=$'),
  original_id text null references saudi_production_invoice(id),document jsonb not null,
  xml text not null check(octet_length(xml)<=1048576),qr text not null,
  actor_id text not null,created_at timestamptz not null default clock_timestamp(),
  unique(installation_id,counter),unique(installation_id,number));
 create index saudi_production_invoice_series on saudi_production_invoice(installation_id,counter desc);
 create table saudi_production_attempt(
  id text primary key,invoice_id text not null references saudi_production_invoice(id),
  credential_version text not null references saudi_production_credential(version),ordinal integer not null check(ordinal between 1 and 5),actor_id text not null,
  created_at timestamptz not null default clock_timestamp(),unique(invoice_id,ordinal));
 create table saudi_production_receipt(
  attempt_id text primary key references saudi_production_attempt(id),
  outcome text not null check(outcome in ('reported','cleared','rejected','authentication_failed','unconfirmed')),
  http_status integer null,warning_count integer not null default 0,error_count integer not null default 0,
  cleared_xml text null check(cleared_xml is null or octet_length(cleared_xml)<=1048576),
  created_at timestamptz not null default clock_timestamp(),check((outcome='cleared')=(cleared_xml is not null)));
 create function saudi_production_invoice_begin() returns trigger language plpgsql as $$
 declare source saudi_order_document%rowtype;prior saudi_production_invoice%rowtype;original saudi_production_invoice%rowtype;active saudi_production_control%rowtype;
 begin
  perform pg_advisory_xact_lock(hashtextextended('saudi-production:'||NEW.installation_id,718490125));
  select * into source from saudi_order_document where id=NEW.source_id;
  select * into active from saudi_production_control where installation_id=NEW.installation_id order by sequence desc limit 1;
  if source.id is null or source.environment<>'production' or source.state<>'awaiting_production_issuer' or source.installation_id<>NEW.installation_id or not active.enabled or active.version is distinct from NEW.credential_version then raise exception 'Active production identity and connected production accounting required';end if;
  select * into prior from saudi_production_invoice where installation_id=NEW.installation_id order by counter desc limit 1;
  if NEW.counter<>coalesce(prior.counter,0)+1 or NEW.previous_hash is distinct from coalesce(prior.invoice_hash,'NWZlY2ViNjZmZmM4NmYzOGQ5NTI3ODZjNmQ2OTZjNzljMmRiYzIzOWRkNGU5MWI0NjcyOWQ3M2EyN2ZiNTdlOQ==') then raise exception 'Sequential production hash chain required';end if;
  if source.kind='invoice' and NEW.original_id is not null then raise exception 'Invoice cannot reference original';end if;
  if source.kind='credit_note' then
   select * into original from saudi_production_invoice where source_id=source.original_id;
   if original.id is null or NEW.original_id is distinct from original.id or original.installation_id<>NEW.installation_id then raise exception 'Issued original production invoice required';end if;
  end if;
  return NEW;
 end$$;
 create trigger saudi_production_invoice_begin before insert on saudi_production_invoice for each row execute function saudi_production_invoice_begin();
 create function saudi_production_attempt_begin() returns trigger language plpgsql as $$
 declare previous saudi_production_attempt%rowtype;status text;
 begin
  perform pg_advisory_xact_lock(hashtextextended('saudi-submit:'||NEW.invoice_id,718490125));
  select * into previous from saudi_production_attempt where invoice_id=NEW.invoice_id order by ordinal desc limit 1;
  select outcome into status from saudi_production_receipt where attempt_id=previous.id;
  if NEW.ordinal<>coalesce(previous.ordinal,0)+1 or (previous.id is not null and (status in ('reported','cleared','rejected') or NEW.actor_id='scheduled-worker' or clock_timestamp()<previous.created_at+interval '5 minutes')) then raise exception 'Do not duplicate or automatically replay an authority request';end if;
  return NEW;
 end$$;
 create trigger saudi_production_attempt_begin before insert on saudi_production_attempt for each row execute function saudi_production_attempt_begin();
 do $$declare t text;begin foreach t in array array['saudi_production_identity','saudi_production_credential','saudi_production_control','saudi_production_invoice','saudi_production_attempt','saudi_production_receipt'] loop
 execute format('create trigger %I before update or delete on %I for each row execute function saudi_fiscal_connection_immutable()',t||'_immutable',t);
 execute format('create trigger %I before truncate on %I for each statement execute function saudi_fiscal_connection_immutable()',t||'_truncate',t);
 end loop;end$$;
 `);
  }
  override async down(): Promise<void> {
    this
      .addSql(`lock table saudi_production_identity,saudi_production_credential,saudi_production_control,saudi_production_invoice,saudi_production_attempt,saudi_production_receipt in access exclusive mode;
 do $$begin if exists(select 1 from saudi_production_identity) or exists(select 1 from saudi_production_invoice) then raise exception 'Production fiscal history prevents downgrade';end if;end$$;
 drop table saudi_production_receipt,saudi_production_attempt,saudi_production_invoice,saudi_production_control,saudi_production_credential,saudi_production_identity;drop function saudi_production_invoice_begin();drop function saudi_production_attempt_begin();`);
  }
}
