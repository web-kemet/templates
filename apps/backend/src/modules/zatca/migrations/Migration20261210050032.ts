import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261210050032 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      create table zatca_simulation_artifact (
        id text primary key check(id ~ '^zsa_[a-f0-9]{32}$'),
        namespace text not null check(namespace ~ '^[A-Za-z0-9_-]{1,100}$'),
        command_key text not null check(command_key ~ '^[a-f0-9]{32}$'),
        command_digest text not null check(command_digest ~ '^[a-f0-9]{64}$'),
        document_id text not null references zatca_invoice(id),
        snapshot_digest text not null check(snapshot_digest ~ '^[a-f0-9]{64}$'),
        credential_version text not null references zatca_simulation_identity(version),
        uuid text not null unique check(uuid=lower(uuid) and uuid ~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'),
        simulation_counter integer not null check(simulation_counter>0),
        previous_invoice_hash text not null check(previous_invoice_hash ~ '^[A-Za-z0-9+/]{43}=$'),
        invoice_hash text not null check(invoice_hash ~ '^[A-Za-z0-9+/]{43}=$'),
        document jsonb not null check(jsonb_typeof(document)='object' and octet_length(document::text)<=250000),
        signing_time text not null check(signing_time ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$'),
        xml text not null check(octet_length(xml)<=1048576),
        xml_digest text not null check(xml_digest ~ '^[a-f0-9]{64}$'),
        created_at timestamptz not null default clock_timestamp(),
        unique(namespace,command_key), unique(namespace,document_id), unique(namespace,simulation_counter)
      );
      create function zatca_simulation_artifact_guard() returns trigger language plpgsql as $$
      declare last_counter integer; last_hash text;
      begin
        if TG_OP<>'INSERT' then raise exception 'Signed simulation artifact history is immutable'; end if;
        perform pg_advisory_xact_lock(hashtextextended('zatca-simulation-artifact:'||NEW.namespace,718490127));
        select simulation_counter,invoice_hash into last_counter,last_hash from zatca_simulation_artifact
          where namespace=NEW.namespace order by simulation_counter desc limit 1;
        if NEW.simulation_counter<>coalesce(last_counter,0)+1 or NEW.previous_invoice_hash<>coalesce(last_hash,'XbY4AcS6Y3kG20vUniUxioh1Clu6GoocYoo1AeXqOxY=') then
          raise exception 'Sequential simulation-only artifact chain required';
        end if;
        if not exists(select 1 from zatca_invoice i where i.id=NEW.document_id and i.sandbox_namespace=NEW.namespace and i.sandbox_digest=NEW.snapshot_digest and i.status='draft' and i.environment='sandbox' and i.sandbox_number is not null) then
          raise exception 'Bound immutable sandbox snapshot required';
        end if;
        perform 1 from zatca_simulation_identity i join zatca_simulation_enrollment e on e.version=i.version and e.installation=i.installation
          where i.version=NEW.credential_version and i.installation=NEW.namespace and i.retired_at is null and e.state='issued_pending_validation' and e.credentials_retired_at is null
          for share of i,e;
        if not found then raise exception 'Active locally bound simulation enrollment required'; end if;
        if NEW.document->>'id' is distinct from NEW.document_id or NEW.document->>'uuid' is distinct from NEW.uuid
          or NEW.document->>'invoice_counter' is distinct from NEW.simulation_counter::text
          or NEW.document->>'previous_invoice_hash' is distinct from NEW.previous_invoice_hash then
          raise exception 'Pinned simulation document identity required';
        end if;
        return NEW;
      end $$;
      create trigger zatca_simulation_artifact_row before insert or update or delete on zatca_simulation_artifact for each row execute function zatca_simulation_artifact_guard();
      create trigger zatca_simulation_artifact_truncate before truncate on zatca_simulation_artifact for each statement execute function zatca_simulation_artifact_guard();
    `);
  }
  override async down(): Promise<void> {
    this.addSql(`lock table zatca_simulation_artifact in access exclusive mode;
      do $$ begin if exists(select 1 from zatca_simulation_artifact) then raise exception 'Cannot remove signed simulation artifact history'; end if; end $$;
      drop table zatca_simulation_artifact; drop function zatca_simulation_artifact_guard();`);
  }
}
