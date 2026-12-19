import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261219250100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      create table merchant_return_restock_install(version integer primary key check(version=1));
      create table merchant_return_restock(
        id text primary key,order_id text not null references "order"(id),inspection_id text not null unique references merchant_return_event(id),
        actor_id text not null,command_id text not null,revision text not null,effect jsonb not null,transaction_id bigint not null,created_at timestamptz not null,unique(order_id,command_id));
      create table merchant_return_stock_effect(restock_id text not null references merchant_return_restock(id),level_id text not null,primary key(restock_id,level_id));
      create trigger merchant_return_restock_immutable before update or delete on merchant_return_restock for each row execute function merchant_order_operation_guard();
      create trigger merchant_return_restock_no_truncate before truncate on merchant_return_restock for each statement execute function merchant_order_operation_guard();
      create trigger merchant_return_stock_effect_immutable before update or delete on merchant_return_stock_effect for each row execute function merchant_order_operation_guard();
      create trigger merchant_return_stock_effect_no_truncate before truncate on merchant_return_stock_effect for each statement execute function merchant_order_operation_guard();
      create trigger merchant_return_restock_install_immutable before update or delete on merchant_return_restock_install for each row execute function merchant_order_operation_guard();
      create trigger merchant_return_restock_install_no_truncate before truncate on merchant_return_restock_install for each statement execute function merchant_order_operation_guard();
      alter function merchant_return_revision(text) rename to merchant_return_record_revision;
      create function merchant_return_revision(target text) returns text language sql stable as $$
        select encode(sha256(convert_to(jsonb_build_object('record',merchant_return_record_revision(target),'restocks',(select jsonb_agg(to_jsonb(r) order by id) from merchant_return_restock r where order_id=target))::text,'UTF8')),'hex') $$;
      create function merchant_return_restock_begin() returns trigger language plpgsql as $$
      declare inspection merchant_return_event%rowtype;entry jsonb;n integer;loc text;item text;t timestamptz;levels jsonb;
      begin
        perform pg_advisory_xact_lock(76124101);
        if current_setting('transaction_isolation')<>'read committed' or NEW.actor_id !~ '^user_[A-Za-z0-9]+$' or NEW.command_id !~ '^[a-f0-9]{32}$' or NEW.revision !~ '^[a-f0-9]{64}$' then raise exception 'Invalid restock identity';end if;
        if not exists(select 1 from merchant_return_restock_install where version=1) then raise exception 'Restock guards not installed';end if;
        select * into inspection from merchant_return_event where id=NEW.inspection_id and order_id=NEW.order_id and action='inspect';
        if inspection.id is null or merchant_return_revision(NEW.order_id) is distinct from NEW.revision then raise exception 'Reload inspected return';end if;
        if exists(select 1 from merchant_order_refund where order_id=NEW.order_id) or not exists(select 1 from "order" where id=NEW.order_id and status='pending' and version=1 and deleted_at is null) then raise exception 'Restock order unsupported';end if;
        t:=clock_timestamp();levels:='[]'::jsonb;
        for entry in select value from jsonb_array_elements(inspection.items) loop
          if (entry->>'restockable')::numeric>0 then
            select count(distinct (i->>'inventory_item_id',d.effect->'fulfillment'->>'location_id')),min(i->>'inventory_item_id'),min(d.effect->'fulfillment'->>'location_id') into n,item,loc
              from merchant_partial_dispatch d,jsonb_array_elements(d.effect->'items') i where d.order_id=NEW.order_id and i->>'line_item_id'=entry->>'line_item_id';
            if n<>1 or not exists(select 1 from stock_location where id=loc and deleted_at is null) then raise exception 'Original single shipping point required';end if;
            levels:=levels||jsonb_build_array(jsonb_build_object('inventory_item_id',item,'location_id',loc,'quantity',(entry->>'restockable')::numeric));
          end if;
        end loop;
        if jsonb_array_length(levels)=0 then raise exception 'No restockable units';end if;
        select jsonb_agg(jsonb_build_object('before',to_jsonb(l),'after',to_jsonb(l)||jsonb_build_object('stocked_quantity',l.stocked_quantity+q.quantity,'raw_stocked_quantity',jsonb_build_object('value',trim_scale(l.stocked_quantity+q.quantity)::text,'precision',20),'updated_at',t)) order by l.id) into NEW.effect
          from (select v->>'inventory_item_id' item,v->>'location_id' loc,sum((v->>'quantity')::numeric) quantity from jsonb_array_elements(levels) v group by 1,2) q
          join inventory_level l on l.inventory_item_id=q.item and l.location_id=q.loc and l.deleted_at is null;
        if NEW.effect is null or jsonb_array_length(NEW.effect)<>(select count(distinct (v->>'inventory_item_id',v->>'location_id')) from jsonb_array_elements(levels) v) or exists(select 1 from jsonb_array_elements(NEW.effect) e where (e->'before'->'raw_stocked_quantity'->>'value')::numeric is distinct from (e->'before'->>'stocked_quantity')::numeric or (e->'before'->>'stocked_quantity')::numeric<(e->'before'->>'reserved_quantity')::numeric or (e->'before'->>'reserved_quantity')::numeric<0 or (e->'before'->'raw_reserved_quantity'->>'value')::numeric is distinct from (e->'before'->>'reserved_quantity')::numeric) then raise exception 'Restock inventory inconsistent';end if;
        NEW.id:='mrst_'||encode(sha256(convert_to(NEW.order_id||':'||NEW.command_id,'UTF8')),'hex');NEW.created_at:=t;NEW.transaction_id:=txid_current();return NEW;
      end $$;
      create trigger merchant_return_restock_begin before insert on merchant_return_restock for each row execute function merchant_return_restock_begin();
      create function merchant_return_stock_guard() returns trigger language plpgsql as $$
      declare r merchant_return_restock%rowtype;e jsonb;
      begin
        if TG_OP='TRUNCATE' then raise exception 'Return inventory truncation forbidden';end if;
        for r in select * from merchant_return_restock where transaction_id=txid_current() loop
          for e in select value from jsonb_array_elements(r.effect) where value->'before'->>'id'=OLD.id loop
            if TG_OP<>'UPDATE' or to_jsonb(OLD) is distinct from e->'before' or to_jsonb(NEW) is distinct from e->'after' then raise exception 'Exact return stock effect required';end if;
            insert into merchant_return_stock_effect(restock_id,level_id) values(r.id,OLD.id);
          end loop;
        end loop;
        if TG_OP='DELETE' then return OLD;end if;return NEW;
      end $$;
      create trigger merchant_return_stock_guard before update or delete on inventory_level for each row execute function merchant_return_stock_guard();
      create trigger merchant_return_inventory_truncate before truncate on inventory_level for each statement execute function merchant_return_stock_guard();
      create function merchant_return_stock_assert() returns trigger language plpgsql as $$
      declare r merchant_return_restock%rowtype;e jsonb;v jsonb;
      begin
        for r in select * from merchant_return_restock where transaction_id=txid_current() loop
          if (select count(*) from merchant_return_stock_effect where restock_id=r.id)<>jsonb_array_length(r.effect) then raise exception 'Return stock effects incomplete';end if;
          for e in select value from jsonb_array_elements(r.effect) loop
            select to_jsonb(l) into v from inventory_level l where id=e->'after'->>'id';
            if v is distinct from e->'after' then raise exception 'Return stock not applied';end if;
          end loop;
        end loop;return null;
      end $$;
      create constraint trigger merchant_return_stock_check after insert on merchant_return_restock deferrable initially deferred for each row execute function merchant_return_stock_assert();
      create constraint trigger merchant_return_stock_check after insert or update or delete on inventory_level deferrable initially deferred for each row execute function merchant_return_stock_assert();
      create constraint trigger merchant_return_stock_check after insert on merchant_return_stock_effect deferrable initially deferred for each row execute function merchant_return_stock_assert();
    `);
  }
  override async down(): Promise<void> {
    this
      .addSql(`lock table merchant_return_restock,merchant_return_restock_install in access exclusive mode;do $$ begin if exists(select 1 from merchant_return_restock) or exists(select 1 from merchant_return_restock_install) then raise exception 'Restock installation/history prevents downgrade';end if;end $$;
      drop trigger merchant_return_stock_check on inventory_level;drop trigger merchant_return_stock_guard on inventory_level;drop trigger merchant_return_inventory_truncate on inventory_level;
      drop table merchant_return_stock_effect;drop table merchant_return_restock;drop table merchant_return_restock_install;drop function merchant_return_stock_assert();drop function merchant_return_stock_guard();drop function merchant_return_restock_begin();drop function merchant_return_revision(text);alter function merchant_return_record_revision(text) rename to merchant_return_revision;`);
  }
}
