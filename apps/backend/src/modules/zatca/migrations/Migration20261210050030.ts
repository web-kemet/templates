import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261210050030 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      create table zatca_simulation_identity (
        version text primary key check(version ~ '^zic_[a-f0-9]{32}$'),
        installation text not null check(installation ~ '^[A-Za-z0-9_-]{1,100}$'),
        command_key text not null check(command_key ~ '^[a-f0-9]{32}$'),
        identity jsonb not null check(jsonb_typeof(identity)='object' and octet_length(identity::text)<=5000),
        csr_pem text not null check(octet_length(csr_pem)<=16000),
        public_key_spki text not null check(octet_length(public_key_spki)<=1000),
        sealed_private_key jsonb null check(jsonb_typeof(sealed_private_key)='object' and sealed_private_key->'schema'='1'::jsonb
          and jsonb_exists_all(sealed_private_key,array['schema','key_id','nonce','tag','ciphertext']) and octet_length(sealed_private_key::text)<=32000),
        retired_at timestamptz null,
        check((retired_at is null and sealed_private_key is not null) or (retired_at is not null and sealed_private_key is null)),
        created_at timestamptz not null default clock_timestamp(),
        unique(installation,command_key)
      );
      create function zatca_simulation_identity_guard() returns trigger language plpgsql as $$ begin
        if TG_OP='UPDATE' and OLD.retired_at is null and NEW.retired_at is not null and NEW.sealed_private_key is null
          and (to_jsonb(OLD)-'retired_at'-'sealed_private_key')=(to_jsonb(NEW)-'retired_at'-'sealed_private_key')
          then return NEW; end if;
        raise exception 'ZATCA simulation identity history is immutable';
      end $$;
      create trigger zatca_simulation_identity_row before update or delete on zatca_simulation_identity for each row execute function zatca_simulation_identity_guard();
      create trigger zatca_simulation_identity_truncate before truncate on zatca_simulation_identity for each statement execute function zatca_simulation_identity_guard();
    `);
  }
  override async down(): Promise<void> {
    this.addSql(`lock table zatca_simulation_identity in access exclusive mode;
      do $$ begin if exists(select 1 from zatca_simulation_identity) then raise exception 'Cannot remove ZATCA simulation identity history'; end if; end $$;
      drop table zatca_simulation_identity; drop function zatca_simulation_identity_guard();`);
  }
}
