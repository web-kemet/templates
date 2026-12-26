import { Migration } from "@medusajs/framework/mikro-orm/migrations";

// Additive: existing unnumbered scaffold drafts are not converted or reinterpreted.
export class Migration20261210050028 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      alter table zatca_invoice
        add column sandbox_namespace text null,
        add column sandbox_key text null,
        add column sandbox_number integer null,
        add column sandbox_digest text null,
        add column sandbox_original_id text null references zatca_invoice(id);
      alter table zatca_invoice add constraint zatca_sandbox_shape check (
        (sandbox_namespace is null and sandbox_key is null and sandbox_number is null and sandbox_digest is null and sandbox_original_id is null)
        or
        (sandbox_namespace ~ '^[A-Za-z0-9_-]{1,100}$' and sandbox_namespace is not null
         and sandbox_key ~ '^[a-f0-9]{32}$' and sandbox_key is not null
         and sandbox_number > 0 and sandbox_number is not null
         and sandbox_digest ~ '^[a-f0-9]{64}$' and sandbox_digest is not null
         and environment='sandbox' and status='draft' and authority_reference is null and deleted_at is null
         and ((document_kind='invoice' and sandbox_original_id is null) or (document_kind='credit_note' and sandbox_original_id is not null))));
      create unique index zatca_sandbox_key_unique on zatca_invoice(sandbox_namespace,sandbox_key);
      create unique index zatca_sandbox_order_unique on zatca_invoice(sandbox_namespace,order_id) where sandbox_number is not null and document_kind='invoice';
      create unique index zatca_sandbox_number_unique on zatca_invoice(sandbox_namespace,sandbox_number);
      create index zatca_sandbox_original on zatca_invoice(sandbox_original_id) where sandbox_original_id is not null;
      create table zatca_sandbox_counter(namespace text primary key check(namespace ~ '^[A-Za-z0-9_-]{1,100}$'), last_number integer not null check(last_number>0));
      create function zatca_sandbox_immutable() returns trigger language plpgsql as $$ begin
        if TG_OP='TRUNCATE' then
          raise exception 'Fiscal history cannot be truncated';
        elsif TG_OP='INSERT' then
          if NEW.sandbox_number is not null and not exists(select 1 from zatca_sandbox_counter c where c.namespace=NEW.sandbox_namespace and c.last_number=NEW.sandbox_number)
          then raise exception 'Reserved sandbox sequence required'; end if;
          if NEW.sandbox_original_id is not null and not exists(
            select 1 from zatca_invoice o where o.id=NEW.sandbox_original_id and o.sandbox_namespace=NEW.sandbox_namespace
              and o.document_kind='invoice' and o.order_id=NEW.order_id and o.sandbox_number is not null)
          then raise exception 'Original sandbox invoice required'; end if;
          return NEW;
        elsif OLD.sandbox_number is not null or (TG_OP='UPDATE' and NEW.sandbox_number is not null) then
          raise exception 'Numbered sandbox fiscal snapshots are immutable';
        end if;
        if TG_OP='DELETE' then return OLD; end if;
        return NEW;
      end $$;
      create function zatca_sandbox_counter_guard() returns trigger language plpgsql as $$ begin
        if TG_OP in ('TRUNCATE','DELETE') then raise exception 'Sandbox sequence cannot be removed'; end if;
        if TG_OP='INSERT' then
          if NEW.last_number<>1 then raise exception 'Sandbox sequence must start at one'; end if;
        elsif NEW.namespace is distinct from OLD.namespace or NEW.last_number<>OLD.last_number+1 then
          raise exception 'Sandbox sequence must advance by one';
        end if;
        return NEW;
      end $$;
      create trigger zatca_sandbox_counter_row before insert or update or delete on zatca_sandbox_counter for each row execute function zatca_sandbox_counter_guard();
      create trigger zatca_sandbox_counter_truncate before truncate on zatca_sandbox_counter for each statement execute function zatca_sandbox_counter_guard();
      create trigger zatca_sandbox_immutable_row before insert or update or delete on zatca_invoice for each row execute function zatca_sandbox_immutable();
      create trigger zatca_sandbox_no_truncate before truncate on zatca_invoice for each statement execute function zatca_sandbox_immutable();
    `);
  }
  override async down(): Promise<void> {
    this.addSql(`
      lock table zatca_invoice,zatca_sandbox_counter in access exclusive mode;
      do $$ begin if exists(select 1 from zatca_invoice where sandbox_number is not null) or exists(select 1 from zatca_sandbox_counter) then
        raise exception 'Cannot remove sandbox fiscal history'; end if; end $$;
      drop trigger zatca_sandbox_no_truncate on zatca_invoice;
      drop trigger zatca_sandbox_immutable_row on zatca_invoice;
      drop function zatca_sandbox_immutable();
      drop table zatca_sandbox_counter;
      drop function zatca_sandbox_counter_guard();
      drop index zatca_sandbox_original;
      drop index zatca_sandbox_number_unique;
      drop index zatca_sandbox_order_unique;
      drop index zatca_sandbox_key_unique;
      alter table zatca_invoice drop constraint zatca_sandbox_shape,
        drop column sandbox_original_id, drop column sandbox_digest, drop column sandbox_number,
        drop column sandbox_key, drop column sandbox_namespace;
    `);
  }
}
