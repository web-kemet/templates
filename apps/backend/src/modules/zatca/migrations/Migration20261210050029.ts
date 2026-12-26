import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261210050029 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      create table zatca_simulation_request(
        id text primary key, namespace text not null, command_key text not null check(command_key ~ '^[a-f0-9]{32}$'),
        document_id text not null references zatca_invoice(id), document_digest text not null,
        credential_version text not null check(credential_version ~ '^[A-Za-z0-9_-]{1,100}$'),
        operation text not null check(operation in ('reporting','clearance','compliance')),
        phase text generated always as (case when operation='compliance' then 'compliance' else 'invoice' end) stored,
        uuid text not null check(uuid=lower(uuid) and uuid ~ '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'), request_body text not null check(octet_length(request_body)<=1500000),
        request_digest text not null check(request_digest ~ '^[a-f0-9]{64}$'),
        created_at timestamptz not null default clock_timestamp(),
        unique(namespace,command_key), unique(namespace,document_id,phase), unique(namespace,uuid,phase)
      );
      create table zatca_simulation_attempt(
        request_id text primary key references zatca_simulation_request(id),
        state text not null default 'dispatching' check(state in ('dispatching','reported','cleared','validation_passed','rejected','authentication_failed','unconfirmed')),
        result jsonb null, started_at timestamptz not null default clock_timestamp(), completed_at timestamptz null,
        check((state='dispatching' and result is null and completed_at is null) or (state<>'dispatching' and result is not null and completed_at is not null
          and jsonb_typeof(result)='object' and jsonb_exists_all(result,array['outcome','environment','automatic_retry_allowed'])
          and result->>'outcome'=state and result->>'environment'='simulation' and result->'automatic_retry_allowed'='false'::jsonb))
      );
      create function zatca_simulation_request_guard() returns trigger language plpgsql as $$ begin
        if TG_OP<>'INSERT' then raise exception 'Simulation submission history is immutable'; end if;
        if not exists(select 1 from zatca_invoice i where i.id=NEW.document_id and i.sandbox_namespace=NEW.namespace
          and i.sandbox_digest=NEW.document_digest and i.sandbox_number is not null and i.environment='sandbox' and i.status='draft')
        then raise exception 'Pinned sandbox fiscal snapshot required'; end if;
        return NEW;
      end $$;
      create trigger zatca_simulation_request_row before insert or update or delete on zatca_simulation_request for each row execute function zatca_simulation_request_guard();
      create trigger zatca_simulation_request_truncate before truncate on zatca_simulation_request for each statement execute function zatca_simulation_request_guard();
      create function zatca_simulation_attempt_guard() returns trigger language plpgsql as $$ begin
        if TG_OP in ('DELETE','TRUNCATE') then raise exception 'Simulation dispatch history cannot be removed'; end if;
        if TG_OP='INSERT' then
          if NEW.state<>'dispatching' then raise exception 'Durable dispatch intent required'; end if;
        elsif OLD.state<>'dispatching' or NEW.state='dispatching' or NEW.request_id<>OLD.request_id or NEW.started_at<>OLD.started_at then
          raise exception 'Simulation dispatch cannot be replayed or rewritten';
        end if;
        return NEW;
      end $$;
      create trigger zatca_simulation_attempt_row before insert or update or delete on zatca_simulation_attempt for each row execute function zatca_simulation_attempt_guard();
      create trigger zatca_simulation_attempt_truncate before truncate on zatca_simulation_attempt for each statement execute function zatca_simulation_attempt_guard();
    `);
  }
  override async down(): Promise<void> {
    this
      .addSql(`lock table zatca_simulation_request,zatca_simulation_attempt in access exclusive mode;
      do $$ begin if exists(select 1 from zatca_simulation_request) or exists(select 1 from zatca_simulation_attempt) then raise exception 'Cannot remove simulation submission history'; end if; end $$;
      drop table zatca_simulation_attempt; drop table zatca_simulation_request;
      drop function zatca_simulation_attempt_guard(); drop function zatca_simulation_request_guard();`);
  }
}
