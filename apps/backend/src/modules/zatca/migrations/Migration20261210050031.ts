import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261210050031 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      create table zatca_simulation_enrollment (
        version text primary key references zatca_simulation_identity(version),
        installation text not null,
        csr_digest text not null check(csr_digest ~ '^[a-f0-9]{64}$'),
        state text not null check(state in ('dispatching','issued_pending_validation','rejected','authentication_failed','unconfirmed')),
        request_id text null check(request_id ~ '^[0-9]{1,100}$'),
        sealed_token jsonb null check(jsonb_typeof(sealed_token)='object' and jsonb_exists_all(sealed_token,array['schema','key_id','nonce','tag','ciphertext']) and sealed_token->'schema'='1'::jsonb and octet_length(sealed_token::text)<=40000),
        sealed_secret jsonb null check(jsonb_typeof(sealed_secret)='object' and jsonb_exists_all(sealed_secret,array['schema','key_id','nonce','tag','ciphertext']) and sealed_secret->'schema'='1'::jsonb and octet_length(sealed_secret::text)<=40000),
        certificate_binding jsonb null check(jsonb_typeof(certificate_binding)='object' and jsonb_exists_all(certificate_binding,array['fingerprint_sha256','valid_from','valid_to','issuer_trust_verified','merchant_identity_verified']) and certificate_binding->'issuer_trust_verified'='false'::jsonb and certificate_binding->'merchant_identity_verified'='false'::jsonb and octet_length(certificate_binding::text)<=4000), credentials_retired_at timestamptz null,
        started_at timestamptz not null default clock_timestamp(), completed_at timestamptz null,
        check((state='dispatching' and completed_at is null) or (state<>'dispatching' and completed_at is not null)),
        check((state='issued_pending_validation' and request_id is not null and certificate_binding is not null
          and ((credentials_retired_at is null and sealed_token is not null and sealed_secret is not null) or (credentials_retired_at is not null and sealed_token is null and sealed_secret is null)))
          or (state<>'issued_pending_validation' and request_id is null and sealed_token is null and sealed_secret is null and certificate_binding is null and credentials_retired_at is null))
      );
      create function zatca_simulation_enrollment_guard() returns trigger language plpgsql as $$ begin
        if TG_OP='INSERT' then
          if NEW.state<>'dispatching' or not exists(select 1 from zatca_simulation_identity i where i.version=NEW.version and i.installation=NEW.installation and i.retired_at is null)
          then raise exception 'Active simulation identity and durable dispatch intent required'; end if;
        elsif TG_OP='UPDATE' then
          if OLD.state='issued_pending_validation' and OLD.credentials_retired_at is null and NEW.credentials_retired_at is not null and NEW.sealed_token is null and NEW.sealed_secret is null
            and (to_jsonb(OLD)-'credentials_retired_at'-'sealed_token'-'sealed_secret')=(to_jsonb(NEW)-'credentials_retired_at'-'sealed_token'-'sealed_secret')
            and exists(select 1 from zatca_simulation_identity i where i.version=OLD.version and i.retired_at is not null)
          then return NEW; end if;
          if OLD.state<>'dispatching' or NEW.state='dispatching' or NEW.version<>OLD.version or NEW.installation<>OLD.installation or NEW.csr_digest<>OLD.csr_digest or NEW.started_at<>OLD.started_at
          then raise exception 'Simulation enrollment cannot be replayed or rewritten'; end if;
          if NEW.state='issued_pending_validation' and not exists(select 1 from zatca_simulation_identity i where i.version=NEW.version and i.installation=NEW.installation and i.retired_at is null)
          then raise exception 'Retired simulation identity cannot be enrolled'; end if;
        else raise exception 'Simulation enrollment history cannot be removed'; end if;
        return NEW;
      end $$;
      create trigger zatca_simulation_enrollment_row before insert or update or delete on zatca_simulation_enrollment for each row execute function zatca_simulation_enrollment_guard();
      create trigger zatca_simulation_enrollment_truncate before truncate on zatca_simulation_enrollment for each statement execute function zatca_simulation_enrollment_guard();
      create function zatca_simulation_enrollment_retire() returns trigger language plpgsql as $$ begin
        if OLD.retired_at is null and NEW.retired_at is not null then
          update zatca_simulation_enrollment set sealed_token=null,sealed_secret=null,credentials_retired_at=NEW.retired_at
            where version=NEW.version and state='issued_pending_validation' and credentials_retired_at is null;
        end if;
        return NEW;
      end $$;
      create trigger zatca_simulation_identity_enrollment_retire after update on zatca_simulation_identity for each row execute function zatca_simulation_enrollment_retire();
    `);
  }
  override async down(): Promise<void> {
    this
      .addSql(`lock table zatca_simulation_enrollment in access exclusive mode;
      do $$ begin if exists(select 1 from zatca_simulation_enrollment) then raise exception 'Cannot remove simulation enrollment history'; end if; end $$;
      drop trigger zatca_simulation_identity_enrollment_retire on zatca_simulation_identity;
      drop function zatca_simulation_enrollment_retire();
      drop table zatca_simulation_enrollment; drop function zatca_simulation_enrollment_guard();`);
  }
}
