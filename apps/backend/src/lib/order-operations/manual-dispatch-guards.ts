import type { Knex } from "@medusajs/framework/mikro-orm/knex";
/** Medusa 2.23.2, full-order manual warehouse dispatch, one local transaction, no carrier API.
 * Expected effects are constructed by PostgreSQL, never accepted from HTTP or a bypass flag.
 */
export async function installManualDispatchGuards(trx: Knex.Transaction) {
  if (trx?.isTransaction !== true)
    throw Error("Guard installation requires transaction");
  await trx.raw(`lock table merchant_order_dispatch,merchant_order_stock_effect,gateway_admission_inventory,
    inventory_level,reservation_item,"order",order_item,order_fulfillment,fulfillment,fulfillment_item,fulfillment_address in access exclusive mode`);
  if (await trx("merchant_order_dispatch").first())
    throw Error("Dispatch guard installation requires no dispatch history");
  const installed = await trx.raw(
    `select count(*)::integer n from pg_trigger where not tgisinternal and tgenabled='O' and tgname in ('gateway_inventory_reservation_guard','gateway_inventory_level_guard')`,
  );
  if (installed.rows[0].n !== 2)
    throw Error("Initial inventory guards required");
  await trx.raw(`
  create function gateway_manual_dispatch_begin() returns trigger language plpgsql as $$
  declare a gateway_admission_accounting%rowtype;o "order"%rowtype;loc text;n integer;f text;addr text;t timestamptz;v jsonb;levels jsonb;
  begin
    if current_setting('transaction_isolation')<>'read committed' then raise exception 'Dispatch isolation unsupported';end if;
    if NEW.actor_id !~ '^user_[A-Za-z0-9]+$' or NEW.command_id !~ '^[a-f0-9]{32}$' or NEW.revision !~ '^[a-f0-9]{64}$' then raise exception 'Dispatch identity invalid';end if;
    perform pg_advisory_xact_lock(76124101);
    select * into a from gateway_admission_accounting where order_id=NEW.order_id for update;
    if a.order_id is null then raise exception 'Paid accounting required';end if;
    perform gateway_assert_admission_accounting(a.admission_id);
    select * into o from "order" where id=a.order_id and deleted_at is null for update;
    if o.status<>'pending' or exists(select 1 from order_fulfillment where order_id=o.id)
      or exists(select 1 from merchant_order_operation where order_id=o.id and kind in ('refund','cancel') and merchant_order_review_active(merchant_order_operation.id))
      or exists(select 1 from order_item where order_id=o.id and (version<>1 or fulfilled_quantity<>0 or shipped_quantity<>0 or delivered_quantity<>0 or return_requested_quantity<>0 or return_received_quantity<>0 or return_dismissed_quantity<>0 or written_off_quantity<>0))
      then raise exception 'Only untouched paid orders can be dispatched';end if;
    select count(distinct location_id),min(location_id) into n,loc from gateway_admission_inventory where admission_id=a.admission_id;
    if n<>1 then raise exception 'Single reserved warehouse required';end if;
    if not exists(select 1 from stock_location where id=loc and deleted_at is null)
      or not exists(select 1 from sales_channel_stock_location where sales_channel_id=o.sales_channel_id and stock_location_id=loc and deleted_at is null)
      then raise exception 'Warehouse no longer eligible';end if;
    if not exists(select 1 from order_item where order_id=o.id and deleted_at is null)
      or exists(select 1 from order_item oi where oi.order_id=o.id and (oi.deleted_at is not null or not exists(select 1 from gateway_admission_inventory c where c.admission_id=a.admission_id and c.line_item_id=oi.item_id)))
      or exists(select 1 from gateway_admission_inventory c left join reservation_item r on r.id=c.reservation_id where c.admission_id=a.admission_id and (r.id is null or r.deleted_at is not null or r.line_item_id<>c.line_item_id or r.quantity<>c.quantity or r.inventory_item_id<>c.inventory_item_id or r.location_id<>c.location_id or (r.raw_quantity->>'value')::numeric is distinct from r.quantity))
      then raise exception 'Inventory commitment changed';end if;
    NEW.id:='mdsp_'||encode(sha256(convert_to(o.id,'UTF8')),'hex');
    NEW.created_at:=clock_timestamp();NEW.transaction_id:=txid_current();t:=NEW.created_at;f:='ful_'||substring(NEW.id from 6);addr:='fuladdr_'||substring(NEW.id from 6);
    select coalesce(jsonb_agg(jsonb_build_object('before',to_jsonb(l),'after',to_jsonb(l)||jsonb_build_object(
      'stocked_quantity',l.stocked_quantity-q.quantity,'raw_stocked_quantity',jsonb_build_object('value',trim_scale(l.stocked_quantity-q.quantity)::text,'precision',20),
      'reserved_quantity',l.reserved_quantity-q.quantity,'raw_reserved_quantity',jsonb_build_object('value',trim_scale(l.reserved_quantity-q.quantity)::text,'precision',20),'updated_at',t))), '[]'::jsonb) into levels
      from (select inventory_item_id,location_id,sum(quantity) quantity from gateway_admission_inventory where admission_id=a.admission_id group by inventory_item_id,location_id) q
      join inventory_level l on l.inventory_item_id=q.inventory_item_id and l.location_id=q.location_id and l.deleted_at is null;
    if jsonb_array_length(levels)<>(select count(*) from (select distinct inventory_item_id,location_id from gateway_admission_inventory where admission_id=a.admission_id) q)
      or exists(select 1 from jsonb_array_elements(levels) e where (e->'after'->>'reserved_quantity')::numeric<0 or (e->'after'->>'stocked_quantity')::numeric<(e->'after'->>'reserved_quantity')::numeric or (e->'before'->'raw_reserved_quantity'->>'value')::numeric is distinct from (e->'before'->>'reserved_quantity')::numeric or (e->'before'->'raw_stocked_quantity'->>'value')::numeric is distinct from (e->'before'->>'stocked_quantity')::numeric)
      then raise exception 'Inventory level changed or insufficient';end if;
    select to_jsonb(jsonb_populate_record(null::fulfillment_address,(to_jsonb(ad)-array['id','created_at','updated_at','deleted_at'])||jsonb_build_object('id',addr,'created_at',t,'updated_at',t))) into v from order_address ad where ad.id=o.shipping_address_id and ad.deleted_at is null;
    if v is null then raise exception 'Shipping address required';end if;
    NEW.effect:=jsonb_build_object('levels',levels,'address',v,
      'fulfillment',to_jsonb(jsonb_populate_record(null::fulfillment,jsonb_build_object('id',f,'location_id',loc,'packed_at',t,'shipped_at',t,'created_by',NEW.actor_id,'marked_shipped_by',NEW.actor_id,'requires_shipping',true,'delivery_address_id',addr,'metadata',jsonb_build_object('merchant_dispatch_id',NEW.id),'created_at',t,'updated_at',t))),
      'link',to_jsonb(jsonb_populate_record(null::order_fulfillment,jsonb_build_object('id','ordful_'||substring(NEW.id from 6),'order_id',o.id,'fulfillment_id',f,'created_at',t,'updated_at',t))),
      'items',(select jsonb_agg(to_jsonb(jsonb_populate_record(null::fulfillment_item,jsonb_build_object('id','fulit_'||substring(c.id from 5),'title',li.title,'sku',coalesce(li.variant_sku,''),'barcode',coalesce(li.variant_barcode,''),'quantity',c.quantity,'raw_quantity',jsonb_build_object('value',trim_scale(c.quantity)::text,'precision',20),'line_item_id',li.id,'inventory_item_id',c.inventory_item_id,'fulfillment_id',f,'created_at',t,'updated_at',t)))) from gateway_admission_inventory c join order_line_item li on li.id=c.line_item_id where c.admission_id=a.admission_id),
      'order_items',(select jsonb_agg(to_jsonb(oi)||jsonb_build_object('fulfilled_quantity',oi.quantity,'raw_fulfilled_quantity',oi.raw_quantity,'shipped_quantity',oi.quantity,'raw_shipped_quantity',oi.raw_quantity,'updated_at',t)) from order_item oi where oi.order_id=o.id),
      'reservations',(select jsonb_agg(to_jsonb(r)||jsonb_build_object('deleted_at',t,'updated_at',t)) from gateway_admission_inventory c join reservation_item r on r.id=c.reservation_id where c.admission_id=a.admission_id));
    return NEW;
  end $$;
  drop trigger merchant_order_dispatch_begin on merchant_order_dispatch;
  create trigger merchant_order_dispatch_begin before insert on merchant_order_dispatch for each row execute function gateway_manual_dispatch_begin();

  create function gateway_assert_manual_dispatch() returns trigger language plpgsql as $$
  declare d merchant_order_dispatch%rowtype;e jsonb;v jsonb;
  begin
    for d in select * from merchant_order_dispatch order by id loop
      perform gateway_assert_admission_accounting((select admission_id from gateway_admission_accounting where order_id=d.order_id));
      if not exists(select 1 from "order" where id=d.order_id and status='pending' and deleted_at is null) then raise exception 'Dispatched order status changed';end if;
      select to_jsonb(r) into v from fulfillment r where id=d.effect->'fulfillment'->>'id';
      if v is distinct from d.effect->'fulfillment' then raise exception 'Dispatch fulfillment changed';end if;
      select to_jsonb(r) into v from fulfillment_address r where id=d.effect->'address'->>'id';
      if v is distinct from d.effect->'address' then raise exception 'Dispatch address changed';end if;
      select to_jsonb(r) into v from order_fulfillment r where id=d.effect->'link'->>'id';
      if v is distinct from d.effect->'link' or (select count(*) from order_fulfillment where order_id=d.order_id)<>1 or (select count(*) from order_fulfillment where fulfillment_id=d.effect->'fulfillment'->>'id')<>1 then raise exception 'Dispatch link changed';end if;
      if (select count(*) from fulfillment_item where fulfillment_id=d.effect->'fulfillment'->>'id')<>jsonb_array_length(d.effect->'items') then raise exception 'Dispatch items changed';end if;
      for e in select * from jsonb_array_elements(d.effect->'items') loop
        select to_jsonb(r) into v from fulfillment_item r where id=e->>'id';
        if v is distinct from e then raise exception 'Dispatch item changed';end if;
      end loop;
      if (select count(*) from order_item where order_id=d.order_id)<>jsonb_array_length(d.effect->'order_items') then raise exception 'Dispatch order lines changed';end if;
      for e in select * from jsonb_array_elements(d.effect->'order_items') loop
        select to_jsonb(r) into v from order_item r where id=e->>'id';
        if v is distinct from e then raise exception 'Dispatch order counters changed';end if;
      end loop;
      for e in select * from jsonb_array_elements(d.effect->'reservations') loop
        select to_jsonb(r) into v from reservation_item r where id=e->>'id';
        if v is distinct from e then raise exception 'Dispatch reservation changed';end if;
      end loop;
      if d.transaction_id=txid_current() then
        for e in select * from jsonb_array_elements(d.effect->'levels') loop
          select to_jsonb(l) into v from inventory_level l where id=e->'after'->>'id';
          if v is distinct from e->'after' then raise exception 'Dispatch stock not applied';end if;
        end loop;
      end if;
      if (select count(*) from merchant_order_stock_effect where dispatch_id=d.id)<>jsonb_array_length(d.effect->'levels') then raise exception 'Dispatch stock effects incomplete';end if;
    end loop;return null;
  end $$;

  create or replace function gateway_inventory_initial_guard() returns trigger language plpgsql as $$
  declare e jsonb;released numeric;
  begin
    if TG_OP='TRUNCATE' then if exists(select 1 from gateway_admission_inventory) then raise exception 'Admission inventory protected';end if;return null;end if;
    if TG_TABLE_NAME='reservation_item' then
      if exists(select 1 from gateway_admission_inventory where reservation_id=OLD.id) then
        if TG_OP='DELETE' then raise exception 'Admission reservation protected';end if;
        if (to_jsonb(NEW)-'updated_at') is distinct from (to_jsonb(OLD)-'updated_at') then
          if not exists(select 1 from merchant_order_dispatch dispatch,jsonb_array_elements(dispatch.effect->'reservations') planned(value) where dispatch.transaction_id=txid_current() and planned.value->>'id'=OLD.id and planned.value=to_jsonb(NEW) and OLD.deleted_at is null and (to_jsonb(OLD)-array['deleted_at','updated_at'])=(planned.value-array['deleted_at','updated_at'])) then raise exception 'Admission reservation protected';end if;
        end if;
      end if;
    else
      if exists(select 1 from gateway_admission_inventory where inventory_item_id=OLD.inventory_item_id and location_id=OLD.location_id) then
        if TG_OP='DELETE' then raise exception 'Admission inventory level protected';end if;
        -- Locate the exact before/after pair, and record precisely one stock effect.
        for e in select level from merchant_order_dispatch dispatch,jsonb_array_elements(dispatch.effect->'levels') level where dispatch.transaction_id=txid_current() and level->'before'=to_jsonb(OLD) and level->'after'=to_jsonb(NEW) loop
          insert into merchant_order_stock_effect(dispatch_id,level_id) select id,OLD.id from merchant_order_dispatch dispatch where dispatch.transaction_id=txid_current() and dispatch.effect->'levels' @> jsonb_build_array(e);
          return NEW;
        end loop;
        select coalesce(sum(c.quantity),0) into released from gateway_admission_inventory c where c.inventory_item_id=OLD.inventory_item_id and c.location_id=OLD.location_id and exists(select 1 from merchant_order_dispatch dispatch where dispatch.order_id=(select order_id from gateway_admission_accounting where admission_id=c.admission_id));
        if NEW.id is distinct from OLD.id or NEW.inventory_item_id is distinct from OLD.inventory_item_id or NEW.location_id is distinct from OLD.location_id or NEW.deleted_at is not null
          or NEW.reserved_quantity<(select coalesce(sum(quantity),0)-released from gateway_admission_inventory where inventory_item_id=OLD.inventory_item_id and location_id=OLD.location_id)
          or NEW.stocked_quantity<NEW.reserved_quantity or NEW.reserved_quantity<0
          or (NEW.raw_reserved_quantity->>'value')::numeric is distinct from NEW.reserved_quantity or (NEW.raw_stocked_quantity->>'value')::numeric is distinct from NEW.stocked_quantity then raise exception 'Admission inventory level protected';end if;
      end if;
    end if;
    if TG_OP='DELETE' then return OLD;end if;return NEW;
  end $$;

  `);
  for (const table of [
    "merchant_order_dispatch",
    "merchant_order_stock_effect",
    "order",
    "fulfillment",
    "fulfillment_item",
    "fulfillment_address",
    "order_fulfillment",
    "order_item",
    "reservation_item",
  ]) {
    await trx.raw(`create constraint trigger gateway_manual_dispatch_check after insert or update or delete on "${table}" deferrable initially deferred for each row execute function gateway_assert_manual_dispatch();
      create trigger gateway_manual_dispatch_no_truncate before truncate on "${table}" for each statement execute function gateway_oq_no_truncate();`);
  }
}
