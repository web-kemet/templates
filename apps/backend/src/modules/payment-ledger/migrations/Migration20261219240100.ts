import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Physical return decisions are append-only; no money or inventory authority. */
export class Migration20261219240100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      create table merchant_return_event(
        sequence bigint generated always as identity unique,id text primary key,
        order_id text not null references "order"(id),request_id text not null,actor_id text not null,
        command_id text not null,revision text not null,action text not null check(action in ('request','approve','reject','inspect')),
        items jsonb not null,created_at timestamptz not null,unique(order_id,command_id));
      create trigger merchant_return_immutable before update or delete on merchant_return_event for each row execute function merchant_order_operation_guard();
      create trigger merchant_return_no_truncate before truncate on merchant_return_event for each statement execute function merchant_order_operation_guard();
      create function merchant_return_revision(target text) returns text language sql stable as $$
        select encode(sha256(convert_to(jsonb_build_object('order',to_jsonb(o),'lines',
          (select jsonb_agg(to_jsonb(i) order by id) from order_item i where order_id=o.id),
          'events',(select jsonb_agg(to_jsonb(e) order by sequence) from merchant_return_event e where order_id=o.id),
          'refunds',(select jsonb_agg(to_jsonb(r) order by id) from merchant_order_refund r where order_id=o.id))::text,'UTF8')),'hex') from "order" o where id=target $$;
      create function merchant_return_begin() returns trigger language plpgsql as $$
      declare previous merchant_return_event%rowtype;entry jsonb;line order_item%rowtype;used numeric;requested numeric;
      begin
        perform pg_advisory_xact_lock(76124101);
        if current_setting('transaction_isolation')<>'read committed' or NEW.actor_id !~ '^user_[A-Za-z0-9]+$' or NEW.command_id !~ '^[a-f0-9]{32}$' or NEW.revision !~ '^[a-f0-9]{64}$' or NEW.request_id !~ '^[a-f0-9]{32}$' then raise exception 'Return identity invalid';end if;
        perform 1 from "order" where id=NEW.order_id and status='pending' and version=1 and deleted_at is null for update;
        if not found or merchant_return_revision(NEW.order_id) is distinct from NEW.revision then raise exception 'Reload return';end if;
        if not exists(select 1 from merchant_partial_dispatch where order_id=NEW.order_id) or exists(select 1 from merchant_order_refund where order_id=NEW.order_id) then raise exception 'Unsupported return or financial command';end if;
        if (select count(*) from merchant_return_event where order_id=NEW.order_id)>=400 or jsonb_typeof(NEW.items)<>'array' or jsonb_array_length(NEW.items) not between 1 and 100 then raise exception 'Return bounds';end if;
        select * into previous from merchant_return_event where order_id=NEW.order_id and request_id=NEW.request_id order by sequence desc limit 1;
        if NEW.action='request' then
          if previous.id is not null then raise exception 'Existing return request';end if;
        elsif NEW.action in ('approve','reject') then
          if previous.action is distinct from 'request' or previous.items<>NEW.items then raise exception 'Return decision requires pending request';end if;
        elsif NEW.action='inspect' then
          if previous.action is distinct from 'approve' then raise exception 'Return inspection requires approval';end if;
          if (select jsonb_agg(jsonb_build_object('line_item_id',v->>'line_item_id','quantity',(v->>'quantity')::numeric) order by v->>'line_item_id') from jsonb_array_elements(NEW.items) v) <> previous.items then raise exception 'Inspect every approved unit exactly once';end if;
        end if;
        if (select count(distinct v->>'line_item_id') from jsonb_array_elements(NEW.items) v)<>jsonb_array_length(NEW.items) then raise exception 'Duplicate return line';end if;
        for entry in select value from jsonb_array_elements(NEW.items) loop
          if entry->>'line_item_id' !~ '^ordli_[A-Za-z0-9]+$' or jsonb_typeof(entry->'quantity') is distinct from 'number' or (entry->>'quantity')::numeric<>trunc((entry->>'quantity')::numeric) or (entry->>'quantity')::numeric not between 1 and 1000000 then raise exception 'Invalid return quantity';end if;
          select * into line from order_item where order_id=NEW.order_id and item_id=entry->>'line_item_id' and deleted_at is null and version=1;
          if line.id is null then raise exception 'Unknown return line';end if;
          if NEW.action='request' then
            select coalesce(sum((v->>'quantity')::numeric),0) into used from merchant_return_event e,jsonb_array_elements(e.items) v where e.order_id=NEW.order_id and e.action='request' and v->>'line_item_id'=entry->>'line_item_id' and not exists(select 1 from merchant_return_event rejected where rejected.order_id=e.order_id and rejected.request_id=e.request_id and rejected.action='reject');
            if used+(entry->>'quantity')::numeric>line.shipped_quantity then raise exception 'Return exceeds shipped quantity';end if;
          end if;
          if NEW.action='inspect' then
            if jsonb_typeof(entry->'restockable') is distinct from 'number' or jsonb_typeof(entry->'damaged') is distinct from 'number' or (entry->>'restockable')::numeric<0 or (entry->>'damaged')::numeric<0 or (entry->>'restockable')::numeric<>trunc((entry->>'restockable')::numeric) or (entry->>'damaged')::numeric<>trunc((entry->>'damaged')::numeric) or (entry->>'restockable')::numeric+(entry->>'damaged')::numeric<>(entry->>'quantity')::numeric then raise exception 'Invalid inspection classification';end if;
          end if;
          if (select count(*) from jsonb_object_keys(entry))<>(case when NEW.action='inspect' then 4 else 2 end) then raise exception 'Unexpected return fields';end if;
        end loop;
        NEW.id:='mret_'||encode(sha256(convert_to(NEW.order_id||':'||NEW.command_id,'UTF8')),'hex');NEW.created_at:=clock_timestamp();return NEW;
      end $$;
      create function merchant_return_refund_block() returns trigger language plpgsql as $$
      begin
        perform pg_advisory_xact_lock(76124101);
        if exists(select 1 from merchant_return_event e where e.order_id=NEW.order_id and e.action='request' and not exists(select 1 from merchant_return_event r where r.order_id=e.order_id and r.request_id=e.request_id and r.action='reject')) then raise exception 'Physical return requires partial-refund reconciliation; full refund blocked';end if;
        return NEW;
      end $$;
      create trigger merchant_return_refund_block before insert on merchant_order_refund for each row execute function merchant_return_refund_block();
      create trigger merchant_return_begin before insert on merchant_return_event for each row execute function merchant_return_begin();
    `);
  }
  override async down(): Promise<void> {
    this.addSql(
      `lock table merchant_return_event in access exclusive mode;do $$ begin if exists(select 1 from merchant_return_event) then raise exception 'Return history prevents downgrade';end if;end $$;drop trigger merchant_return_refund_block on merchant_order_refund;drop function merchant_return_refund_block();drop table merchant_return_event;drop function merchant_return_begin();drop function merchant_return_revision(text);`,
    );
  }
}
