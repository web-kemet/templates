import type { Knex } from "@medusajs/framework/mikro-orm/knex";
/** Native Medusa 2.23.2. Single point, integer quantities, one 1:1 tracked inventory component per line. */
export async function installPartialDispatchGuards(trx: Knex.Transaction) {
  if (trx?.isTransaction !== true) throw Error("Transaction required");
  await trx.raw(`select pg_advisory_xact_lock(76124101);lock table merchant_partial_dispatch,merchant_partial_stock_effect,merchant_order_dispatch,
    inventory_level,reservation_item,stock_location,sales_channel_stock_location,"order",order_item,order_line_item,order_address,order_fulfillment,fulfillment,fulfillment_item,fulfillment_address in access exclusive mode`);
  if (await trx("merchant_partial_dispatch").first())
    throw Error("Partial dispatch install requires no partial history");
  const triggerState = await trx.raw(
    "select count(*)::integer n from pg_trigger where not tgisinternal and tgenabled='O' and tgname in ('gateway_manual_dispatch_check','gateway_inventory_reservation_guard','gateway_inventory_level_guard')",
  );
  if (triggerState.rows[0].n !== 11)
    throw Error("Active manual dispatch guards required");
  const source = await trx.raw(
    `select pg_get_functiondef(to_regprocedure('gateway_inventory_initial_guard()')) definition`,
  );
  const original: string = source.rows[0]?.definition || "";
  if (
    !original.includes("merchant_order_stock_effect") ||
    original.includes("merchant_partial_dispatch")
  )
    throw Error("Known manual dispatch inventory guard required");
  const delivery = await trx.raw(
    "select pg_get_functiondef(to_regprocedure('gateway_delivery_snapshot(text)')) definition",
  );
  if (!delivery.rows[0]?.definition?.includes("'fulfillments'"))
    throw Error("Multi-shipment delivery guards required");
  await trx.raw(`
    create function gateway_partial_snapshot(target text) returns jsonb language plpgsql as $$
    declare a gateway_admission_accounting%rowtype;o "order"%rowtype;n integer;loc text;s jsonb;
    begin
      select * into a from gateway_admission_accounting where order_id=target;
      select * into o from "order" where id=target and deleted_at is null;
      if a.order_id is null or o.id is null or o.status<>'pending' or o.version<>1
        or exists(select 1 from merchant_order_dispatch where order_id=target)
        or exists(select 1 from merchant_order_delivery where order_id=target)
        or exists(select 1 from merchant_order_refund where order_id=target)
        or exists(select 1 from merchant_order_operation where order_id=target and kind in ('refund','cancel') and merchant_order_review_active(merchant_order_operation.id))
        or (select count(*) from merchant_partial_dispatch where order_id=target)>=100 then return null;end if;
      perform gateway_assert_admission_accounting(a.admission_id);
      select count(distinct location_id),min(location_id) into n,loc from gateway_admission_inventory where admission_id=a.admission_id;
      if n<>1 or not exists(select 1 from stock_location where id=loc and deleted_at is null)
        or not exists(select 1 from sales_channel_stock_location where sales_channel_id=o.sales_channel_id and stock_location_id=loc and deleted_at is null) then return null;end if;
      if (select count(*) from order_item where order_id=target) not between 1 and 100
        or exists(select 1 from order_item oi where oi.order_id=target and (oi.deleted_at is not null or oi.version<>1 or oi.quantity<>trunc(oi.quantity) or oi.quantity not between 1 and 1000000 or oi.shipped_quantity<>trunc(oi.shipped_quantity) or oi.shipped_quantity<0 or oi.shipped_quantity>oi.quantity or oi.fulfilled_quantity<>oi.shipped_quantity or oi.delivered_quantity<>0 or oi.return_requested_quantity<>0 or oi.return_received_quantity<>0 or oi.return_dismissed_quantity<>0 or oi.written_off_quantity<>0
          or (oi.raw_quantity->>'value')::numeric is distinct from oi.quantity or (oi.raw_shipped_quantity->>'value')::numeric is distinct from oi.shipped_quantity or (oi.raw_fulfilled_quantity->>'value')::numeric is distinct from oi.fulfilled_quantity
          or (select count(*) from gateway_admission_inventory c where c.admission_id=a.admission_id and c.line_item_id=oi.item_id and c.quantity=oi.quantity)<>1))
        or (select count(*) from gateway_admission_inventory where admission_id=a.admission_id)<>(select count(*) from order_item where order_id=target)
        or not exists(select 1 from order_item where order_id=target and shipped_quantity<quantity) then return null;end if;
      if exists(select 1 from gateway_admission_inventory c join order_item oi on oi.order_id=target and oi.item_id=c.line_item_id left join reservation_item r on r.id=c.reservation_id
        where c.admission_id=a.admission_id and (r.id is null or r.line_item_id<>c.line_item_id or r.inventory_item_id<>c.inventory_item_id or r.location_id<>c.location_id or (r.raw_quantity->>'value')::numeric is distinct from r.quantity
        or (oi.shipped_quantity<oi.quantity and (r.deleted_at is not null or r.quantity<>oi.quantity-oi.shipped_quantity))
        or (oi.shipped_quantity=oi.quantity and r.deleted_at is null))) then return null;end if;
      if exists(select 1 from order_fulfillment l where l.order_id=target and not exists(select 1 from merchant_partial_dispatch d where d.order_id=target and d.effect->'link'->>'id'=l.id)) then return null;end if;
      if not exists(select 1 from order_address where id=o.shipping_address_id and deleted_at is null) then return null;end if;
      s:=jsonb_build_object('order',to_jsonb(o),'items',(select jsonb_agg(to_jsonb(i) order by id) from order_item i where order_id=target),
        'address',(select to_jsonb(ad) from order_address ad where id=o.shipping_address_id),
        'reservations',(select jsonb_agg(to_jsonb(r) order by r.id) from gateway_admission_inventory c join reservation_item r on r.id=c.reservation_id where c.admission_id=a.admission_id),
        'levels',(select jsonb_agg(to_jsonb(l) order by id) from inventory_level l where deleted_at is null and exists(select 1 from gateway_admission_inventory c where c.admission_id=a.admission_id and c.inventory_item_id=l.inventory_item_id and c.location_id=l.location_id)),
        'history',(select coalesce(jsonb_agg(d.id order by sequence),'[]'::jsonb) from merchant_partial_dispatch d where d.order_id=target),
        'review_decisions',(select coalesce(jsonb_agg(to_jsonb(e) order by sequence),'[]'::jsonb) from merchant_order_review_event e join merchant_order_operation op on op.id=e.operation_id where op.order_id=target),
        'reviews',(select coalesce(jsonb_agg(to_jsonb(r) order by id),'[]'::jsonb) from merchant_order_operation r where order_id=target));
      return s;
    end $$;
    create function gateway_partial_revision(target text) returns text language sql as $$
      select encode(sha256(convert_to(gateway_partial_snapshot(target)::text,'UTF8')),'hex') $$;
    create function gateway_partial_begin() returns trigger language plpgsql as $$
    declare a gateway_admission_accounting%rowtype;s jsonb;t timestamptz;f text;addr text;loc text;levels jsonb;v jsonb;
    begin
      perform pg_advisory_xact_lock(76124101);
      if current_setting('transaction_isolation')<>'read committed' or NEW.actor_id !~ '^user_[A-Za-z0-9]+$' or NEW.command_id !~ '^[a-f0-9]{32}$' or NEW.revision !~ '^[a-f0-9]{64}$' then raise exception 'Partial dispatch identity or isolation invalid';end if;
      s:=gateway_partial_snapshot(NEW.order_id);
      if s is null or gateway_partial_revision(NEW.order_id) is distinct from NEW.revision then raise exception 'Partial dispatch requires reload or review';end if;
      if jsonb_typeof(NEW.selection)<>'array' or jsonb_array_length(NEW.selection) not between 1 and 100 then raise exception 'Selected quantities required';end if;
      if exists(select 1 from jsonb_array_elements(NEW.selection) q where jsonb_typeof(q)<>'object' or (select count(*) from jsonb_object_keys(q))<>2 or not(q ? 'line_item_id' and q ? 'quantity') or jsonb_typeof(q->'line_item_id')<>'string' or q->>'line_item_id' !~ '^ordli_[A-Za-z0-9]+$' or jsonb_typeof(q->'quantity')<>'number' or q->>'quantity' !~ '^[1-9][0-9]{0,6}$')
        or (select count(distinct q->>'line_item_id') from jsonb_array_elements(NEW.selection) q)<>jsonb_array_length(NEW.selection) then raise exception 'Invalid selected quantities';end if;
      if exists(select 1 from jsonb_array_elements(NEW.selection) q left join order_item oi on oi.order_id=NEW.order_id and oi.item_id=q->>'line_item_id' where oi.id is null or (q->>'quantity')::numeric>oi.quantity-oi.shipped_quantity) then raise exception 'Selected quantity exceeds remaining';end if;
      select * into a from gateway_admission_accounting where order_id=NEW.order_id;
      select min(location_id) into loc from gateway_admission_inventory where admission_id=a.admission_id;
      NEW.id:='mpds_'||encode(sha256(convert_to(NEW.order_id||':'||NEW.command_id,'UTF8')),'hex');NEW.created_at:=clock_timestamp();NEW.transaction_id:=txid_current();t:=NEW.created_at;f:='ful_'||substring(NEW.id from 6);addr:='fuladdr_'||substring(NEW.id from 6);
      select coalesce(jsonb_agg(jsonb_build_object('before',to_jsonb(l),'after',to_jsonb(l)||jsonb_build_object('stocked_quantity',l.stocked_quantity-q.quantity,'raw_stocked_quantity',jsonb_build_object('value',trim_scale(l.stocked_quantity-q.quantity)::text,'precision',20),'reserved_quantity',l.reserved_quantity-q.quantity,'raw_reserved_quantity',jsonb_build_object('value',trim_scale(l.reserved_quantity-q.quantity)::text,'precision',20),'updated_at',t))),'[]'::jsonb) into levels
        from (select c.inventory_item_id,c.location_id,sum((sel->>'quantity')::numeric) quantity from gateway_admission_inventory c join jsonb_array_elements(NEW.selection) sel on sel->>'line_item_id'=c.line_item_id where c.admission_id=a.admission_id group by c.inventory_item_id,c.location_id) q
        join inventory_level l on l.inventory_item_id=q.inventory_item_id and l.location_id=q.location_id and l.deleted_at is null;
      if jsonb_array_length(levels)<>(select count(distinct c.inventory_item_id) from gateway_admission_inventory c join jsonb_array_elements(NEW.selection) q on q->>'line_item_id'=c.line_item_id where c.admission_id=a.admission_id)
        or exists(select 1 from jsonb_array_elements(levels) e where (e->'after'->>'reserved_quantity')::numeric<0 or (e->'after'->>'stocked_quantity')::numeric<(e->'after'->>'reserved_quantity')::numeric or (e->'before'->'raw_reserved_quantity'->>'value')::numeric is distinct from (e->'before'->>'reserved_quantity')::numeric or (e->'before'->'raw_stocked_quantity'->>'value')::numeric is distinct from (e->'before'->>'stocked_quantity')::numeric) then raise exception 'Partial dispatch inventory inconsistent';end if;
      select to_jsonb(jsonb_populate_record(null::fulfillment_address,((s->'address')-array['id','created_at','updated_at','deleted_at'])||jsonb_build_object('id',addr,'created_at',t,'updated_at',t))) into v;
      NEW.effect:=jsonb_build_object('levels',levels,'address',v,
        'fulfillment',to_jsonb(jsonb_populate_record(null::fulfillment,jsonb_build_object('id',f,'location_id',loc,'packed_at',t,'shipped_at',t,'created_by',NEW.actor_id,'marked_shipped_by',NEW.actor_id,'requires_shipping',true,'delivery_address_id',addr,'metadata',jsonb_build_object('merchant_partial_dispatch_id',NEW.id),'created_at',t,'updated_at',t))),
        'link',to_jsonb(jsonb_populate_record(null::order_fulfillment,jsonb_build_object('id','ordful_'||substring(NEW.id from 6),'order_id',NEW.order_id,'fulfillment_id',f,'created_at',t,'updated_at',t))),
        'items',(select jsonb_agg(to_jsonb(jsonb_populate_record(null::fulfillment_item,jsonb_build_object('id','fulit_'||substring(NEW.id from 6)||'_'||substring(c.id from 5),'title',li.title,'sku',coalesce(li.variant_sku,''),'barcode',coalesce(li.variant_barcode,''),'quantity',(q->>'quantity')::numeric,'raw_quantity',jsonb_build_object('value',q->>'quantity','precision',20),'line_item_id',li.id,'inventory_item_id',c.inventory_item_id,'fulfillment_id',f,'created_at',t,'updated_at',t)))) from gateway_admission_inventory c join order_line_item li on li.id=c.line_item_id join jsonb_array_elements(NEW.selection) q on q->>'line_item_id'=c.line_item_id where c.admission_id=a.admission_id),
        'order_items',(select jsonb_agg(case when q is null then to_jsonb(oi) else to_jsonb(oi)||jsonb_build_object('fulfilled_quantity',oi.fulfilled_quantity+(q->>'quantity')::numeric,'raw_fulfilled_quantity',jsonb_build_object('value',trim_scale(oi.fulfilled_quantity+(q->>'quantity')::numeric)::text,'precision',20),'shipped_quantity',oi.shipped_quantity+(q->>'quantity')::numeric,'raw_shipped_quantity',jsonb_build_object('value',trim_scale(oi.shipped_quantity+(q->>'quantity')::numeric)::text,'precision',20),'updated_at',t) end order by oi.id) from order_item oi left join jsonb_array_elements(NEW.selection) q on q->>'line_item_id'=oi.item_id where oi.order_id=NEW.order_id),
        'reservations',(select jsonb_agg(case when q is null then to_jsonb(r) else to_jsonb(r)||case when r.quantity=(q->>'quantity')::numeric then jsonb_build_object('deleted_at',t,'updated_at',t) else jsonb_build_object('quantity',r.quantity-(q->>'quantity')::numeric,'raw_quantity',jsonb_build_object('value',trim_scale(r.quantity-(q->>'quantity')::numeric)::text,'precision',20),'updated_at',t) end end order by r.id) from gateway_admission_inventory c join reservation_item r on r.id=c.reservation_id left join jsonb_array_elements(NEW.selection) q on q->>'line_item_id'=c.line_item_id where c.admission_id=a.admission_id));
      return NEW;
    end $$;
    drop trigger merchant_partial_dispatch_begin on merchant_partial_dispatch;
    create trigger merchant_partial_dispatch_begin before insert on merchant_partial_dispatch for each row execute function gateway_partial_begin();
    create function gateway_assert_partial_dispatch() returns trigger language plpgsql as $$
    declare d merchant_partial_dispatch%rowtype;e jsonb;v jsonb;latest merchant_partial_dispatch%rowtype;
    begin
      for d in select * from merchant_partial_dispatch order by sequence loop
        perform gateway_assert_admission_accounting((select admission_id from gateway_admission_accounting where order_id=d.order_id));
        if not exists(select 1 from "order" where id=d.order_id and status='pending' and version=1 and deleted_at is null) then raise exception 'Partial dispatch order changed';end if;
        select to_jsonb(x) into v from fulfillment x where id=d.effect->'fulfillment'->>'id';
        if v is distinct from gateway_delivery_expected('fulfillment',d.effect->'fulfillment'->>'id',d.effect->'fulfillment') then raise exception 'Partial dispatch fulfillment changed';end if;
        select to_jsonb(x) into v from fulfillment_address x where id=d.effect->'address'->>'id';if v is distinct from d.effect->'address' then raise exception 'Partial dispatch address changed';end if;
        select to_jsonb(x) into v from order_fulfillment x where id=d.effect->'link'->>'id';if v is distinct from d.effect->'link' or (select count(*) from order_fulfillment where fulfillment_id=d.effect->'fulfillment'->>'id')<>1 then raise exception 'Partial dispatch link changed';end if;
        if (select count(*) from fulfillment_item where fulfillment_id=d.effect->'fulfillment'->>'id')<>jsonb_array_length(d.effect->'items') then raise exception 'Partial dispatch items changed';end if;
        for e in select * from jsonb_array_elements(d.effect->'items') loop
          select to_jsonb(x) into v from fulfillment_item x where id=e->>'id';if v is distinct from e then raise exception 'Partial dispatch item changed';end if;
        end loop;
        if d.transaction_id=txid_current() then
          for e in select * from jsonb_array_elements(d.effect->'levels') loop
            select to_jsonb(x) into v from inventory_level x where id=e->'after'->>'id';if v is distinct from e->'after' then raise exception 'Partial dispatch stock not applied';end if;
          end loop;
        end if;
        if (select count(*) from merchant_partial_stock_effect where dispatch_id=d.id)<>jsonb_array_length(d.effect->'levels') then raise exception 'Partial dispatch stock effects incomplete';end if;
      end loop;
      for latest in select distinct on (order_id) * from merchant_partial_dispatch order by order_id,sequence desc loop
        if (select count(*) from order_fulfillment where order_id=latest.order_id)<>(select count(*) from merchant_partial_dispatch where order_id=latest.order_id) or (select count(*) from order_item where order_id=latest.order_id)<>jsonb_array_length(latest.effect->'order_items') then raise exception 'Partial dispatch graph changed';end if;
        for e in select * from jsonb_array_elements(latest.effect->'order_items') loop
          select to_jsonb(x) into v from order_item x where id=e->>'id';if v is distinct from gateway_delivery_expected('order_item',e->>'id',e) then raise exception 'Partial dispatch counters changed';end if;
        end loop;
        for e in select * from jsonb_array_elements(latest.effect->'reservations') loop
          select to_jsonb(x) into v from reservation_item x where id=e->>'id';if v is distinct from e then raise exception 'Partial dispatch reservation changed';end if;
        end loop;
      end loop;return null;
    end $$;`);
  // Narrow exact-effect exceptions only, retaining all original full-dispatch and floor checks.
  let sql = original;
  const marker = "    if TG_TABLE_NAME='reservation_item' then";
  if (!sql.includes(marker)) throw Error("Unknown inventory guard version");
  sql = sql.replace(
    marker,
    `
    if TG_OP='UPDATE' then
      if TG_TABLE_NAME='reservation_item' and exists(select 1 from merchant_partial_dispatch d,jsonb_array_elements(d.effect->'reservations') planned where d.transaction_id=txid_current() and planned->>'id'=OLD.id and planned=to_jsonb(NEW)) then return NEW;end if;
      if TG_TABLE_NAME='inventory_level' then
        for e in select level from merchant_partial_dispatch d,jsonb_array_elements(d.effect->'levels') level where d.transaction_id=txid_current() and level->'before'=to_jsonb(OLD) and level->'after'=to_jsonb(NEW) loop
          insert into merchant_partial_stock_effect(dispatch_id,level_id) select id,OLD.id from merchant_partial_dispatch d where d.transaction_id=txid_current() and d.effect->'levels' @> jsonb_build_array(e);return NEW;
        end loop;
      end if;
    end if;
${marker}`,
  );
  const floor = "        if NEW.id is distinct from OLD.id";
  if (!sql.includes(floor)) throw Error("Unknown inventory floor guard");
  sql = sql.replace(
    floor,
    `        released:=released+coalesce((select sum((q->>'quantity')::numeric) from merchant_partial_dispatch d join gateway_admission_accounting a on a.order_id=d.order_id join gateway_admission_inventory c on c.admission_id=a.admission_id join jsonb_array_elements(d.selection) q on q->>'line_item_id'=c.line_item_id where c.inventory_item_id=OLD.inventory_item_id and c.location_id=OLD.location_id),0);
${floor}`,
  );
  await trx.raw(sql);
  for (const table of [
    "merchant_partial_dispatch",
    "merchant_partial_stock_effect",
    "order",
    "order_item",
    "order_fulfillment",
    "fulfillment",
    "fulfillment_item",
    "fulfillment_address",
    "reservation_item",
  ]) {
    await trx.raw(
      `create constraint trigger gateway_partial_dispatch_check after insert or update or delete on ?? deferrable initially deferred for each row execute function gateway_assert_partial_dispatch();create trigger gateway_partial_no_truncate before truncate on ?? for each statement execute function merchant_order_operation_guard()`,
      [table, table],
    );
  }
}
