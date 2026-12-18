import type { Knex } from "@medusajs/framework/mikro-orm/knex";
/** Physical-delivery attestation only. No money, stock, returns or completion of financial obligations. */
export async function installDeliveryGuards(
  trx: Knex.Transaction,
  options: { upgrade?: boolean } = {},
) {
  if (trx?.isTransaction !== true) throw Error("Transaction required");
  await trx.raw(`select pg_advisory_xact_lock(76124101);
    lock table merchant_order_delivery,merchant_order_dispatch,merchant_order_refund,"order",order_item,order_fulfillment,fulfillment,fulfillment_item in access exclusive mode`);
  if (options.upgrade) {
    const installed = await trx.raw(
      "select count(*)::integer n from pg_trigger where not tgisinternal and tgenabled='O' and tgname='gateway_delivery_check'",
    );
    const original = await trx.raw(
      "select pg_get_functiondef(to_regprocedure('gateway_assert_delivery()')) definition",
    );
    if (
      installed.rows[0].n !== 5 ||
      !original.rows[0]?.definition?.includes("Delivery fulfillment changed")
    )
      throw Error("Known delivery guards required for upgrade");
  }
  if (!options.upgrade && (await trx("merchant_order_delivery").first()))
    throw Error("Delivery guard install requires no delivery history");
  await trx.raw(`
    create or replace function gateway_delivery_snapshot(target text) returns jsonb language plpgsql as $$
    declare o "order"%rowtype;f fulfillment%rowtype;v jsonb;
    begin
      select * into o from "order" where id=target and deleted_at is null;
      if o.id is null or o.status<>'pending' or o.version<>1 or exists(select 1 from merchant_order_refund where order_id=target) then return null;end if;
      if (select count(*) from order_fulfillment where order_id=target) not between 1 and 100 then return null;end if;
      if exists(select 1 from order_fulfillment l left join fulfillment ff on ff.id=l.fulfillment_id where l.order_id=target and (l.deleted_at is not null or ff.id is null or ff.deleted_at is not null or ff.canceled_at is not null or ff.shipped_at is null or ff.delivered_at is not null or (select count(*) from order_fulfillment where fulfillment_id=ff.id)<>1)) or (select count(distinct ff.location_id) from fulfillment ff join order_fulfillment l on l.fulfillment_id=ff.id where l.order_id=target)<>1 then return null;end if;
      select ff.* into f from fulfillment ff join order_fulfillment l on l.fulfillment_id=ff.id where l.order_id=target and l.deleted_at is null order by ff.id limit 1;
      if f.id is null or f.deleted_at is not null or f.canceled_at is not null or f.shipped_at is null or f.delivered_at is not null then return null;end if;
      if not exists(select 1 from order_item where order_id=target)
        or (select count(*) from order_item where order_id=target)>100
        or exists(select 1 from order_item where order_id=target and (deleted_at is not null or version<>o.version or quantity<=0 or fulfilled_quantity<>quantity or shipped_quantity<>quantity or delivered_quantity<>0 or return_requested_quantity<>0 or return_received_quantity<>0 or return_dismissed_quantity<>0 or written_off_quantity<>0 or (raw_quantity->>'value')::numeric is distinct from quantity or (raw_shipped_quantity->>'value')::numeric is distinct from shipped_quantity)) then return null;end if;
      if exists(select 1 from order_item oi where oi.order_id=target and (select coalesce(sum(fi.quantity),0) from fulfillment_item fi join order_fulfillment l on l.fulfillment_id=fi.fulfillment_id where l.order_id=target and fi.line_item_id=oi.item_id and fi.deleted_at is null)<>oi.quantity)
        or exists(select 1 from fulfillment_item fi join order_fulfillment l on l.fulfillment_id=fi.fulfillment_id where l.order_id=target and (fi.deleted_at is not null or not exists(select 1 from order_item oi where oi.order_id=target and oi.item_id=fi.line_item_id))) then return null;end if;
      if (select count(*) from order_payment_collection where order_id=target and deleted_at is null)<>1 or (select count(*) from payment p join order_payment_collection l on l.payment_collection_id=p.payment_collection_id where l.order_id=target and l.deleted_at is null)<>1 then return null;end if;
      if not exists(select 1 from order_payment_collection l join payment p on p.payment_collection_id=l.payment_collection_id where l.order_id=target and l.deleted_at is null and p.deleted_at is null and p.captured_at is not null and p.canceled_at is null and not exists(select 1 from refund r where r.payment_id=p.id) and (select coalesce(sum(c.amount),0) from capture c where c.payment_id=p.id and c.deleted_at is null)=p.amount) then return null;end if;
      v:=jsonb_build_object('order',to_jsonb(o),'fulfillment',to_jsonb(f),
        'fulfillments',(select jsonb_agg(to_jsonb(ff) order by ff.id) from fulfillment ff join order_fulfillment l on l.fulfillment_id=ff.id where l.order_id=target),
        'links',(select jsonb_agg(to_jsonb(l) order by id) from order_fulfillment l where order_id=target),
        'items',(select jsonb_agg(to_jsonb(i) order by id) from order_item i where order_id=target),
        'fulfillment_items',(select jsonb_agg(to_jsonb(i) order by id) from fulfillment_item i where exists(select 1 from order_fulfillment l where l.order_id=target and l.fulfillment_id=i.fulfillment_id)),
        'payments',(select jsonb_agg(jsonb_build_object('id',p.id,'captured_at',p.captured_at,'amount',p.amount,'canceled_at',p.canceled_at,'updated_at',p.updated_at) order by p.id) from payment p join order_payment_collection l on l.payment_collection_id=p.payment_collection_id where l.order_id=target and l.deleted_at is null),
        'reviews',(select coalesce(jsonb_agg(to_jsonb(r) order by id),'[]'::jsonb) from merchant_order_operation r where order_id=target));
      return v;
    end $$;
    create or replace function gateway_delivery_revision(target text) returns text language sql as $$
      select encode(sha256(convert_to(gateway_delivery_snapshot(target)::text,'UTF8')),'hex') $$;
    create or replace function gateway_delivery_begin() returns trigger language plpgsql as $$
    declare s jsonb;t timestamptz;
    begin
      perform pg_advisory_xact_lock(76124101);
      if current_setting('transaction_isolation')<>'read committed' then raise exception 'Delivery isolation unsupported';end if;
      if NEW.actor_id !~ '^user_[A-Za-z0-9]+$' or NEW.command_id !~ '^[a-f0-9]{32}$' or NEW.revision !~ '^[a-f0-9]{64}$' then raise exception 'Delivery identity invalid';end if;
      s:=gateway_delivery_snapshot(NEW.order_id);
      if s is null or gateway_delivery_revision(NEW.order_id) is distinct from NEW.revision then raise exception 'Delivery requires reload or review';end if;
      NEW.id:='mdlv_'||encode(sha256(convert_to(NEW.order_id,'UTF8')),'hex');NEW.created_at:=clock_timestamp();t:=NEW.created_at;
      NEW.effect:=jsonb_build_object('before',s,'fulfillment',s->'fulfillment'||jsonb_build_object('delivered_at',t,'updated_at',t),
        'fulfillments',(select jsonb_agg(e||jsonb_build_object('delivered_at',t,'updated_at',t)) from jsonb_array_elements(s->'fulfillments') e),
        'items',(select jsonb_agg(e||jsonb_build_object('delivered_quantity',e->'quantity','raw_delivered_quantity',e->'raw_quantity','updated_at',t)) from jsonb_array_elements(s->'items') e));
      return NEW;
    end $$;
    drop trigger merchant_order_delivery_begin on merchant_order_delivery;
    create trigger merchant_order_delivery_begin before insert on merchant_order_delivery for each row execute function gateway_delivery_begin();
    create or replace function gateway_delivery_expected(table_name text,target text,original jsonb) returns jsonb language sql as $$
      select coalesce((select e from merchant_order_delivery d,jsonb_array_elements(case when table_name='fulfillment' then coalesce(d.effect->'fulfillments',jsonb_build_array(d.effect->'fulfillment')) else d.effect->'items' end) e where e->>'id'=target),original) $$;
    create or replace function gateway_assert_delivery() returns trigger language plpgsql as $$
    declare d merchant_order_delivery%rowtype;e jsonb;v jsonb;
    begin
      for d in select * from merchant_order_delivery loop
        for e in select * from jsonb_array_elements(coalesce(d.effect->'fulfillments',jsonb_build_array(d.effect->'fulfillment'))) loop
          select to_jsonb(f) into v from fulfillment f where id=e->>'id';
          if v is distinct from e then raise exception 'Delivery fulfillment changed';end if;
        end loop;
        if (select count(*) from order_item where order_id=d.order_id)<>jsonb_array_length(d.effect->'items') then raise exception 'Delivery counters changed';end if;
        for e in select * from jsonb_array_elements(d.effect->'items') loop
          select to_jsonb(i) into v from order_item i where id=e->>'id';
          if v is distinct from e then raise exception 'Delivery counters changed';end if;
        end loop;
        select jsonb_agg(to_jsonb(l) order by id) into v from order_fulfillment l where order_id=d.order_id;
        if v is distinct from d.effect->'before'->'links' then raise exception 'Delivery link changed';end if;
        select jsonb_agg(to_jsonb(i) order by id) into v from fulfillment_item i where exists(select 1 from order_fulfillment l where l.order_id=d.order_id and l.fulfillment_id=i.fulfillment_id);
        if v is distinct from d.effect->'before'->'fulfillment_items' then raise exception 'Delivery items changed';end if;
      end loop;return null;
    end $$;`);
  // Upgrade only two exact snapshot comparisons. All original quote/money/stock guards remain.
  const fn = await trx.raw(
    `select pg_get_functiondef(to_regprocedure('gateway_assert_manual_dispatch()')) definition`,
  );
  if (
    fn.rows[0]?.definition &&
    !fn.rows[0].definition.includes("gateway_delivery_expected")
  ) {
    let sql: string = fn.rows[0].definition;
    const replacements = [
      [
        "v is distinct from d.effect->'fulfillment'",
        "v is distinct from gateway_delivery_expected('fulfillment',d.effect->'fulfillment'->>'id',d.effect->'fulfillment')",
      ],
      [
        "v is distinct from e then raise exception 'Dispatch order counters changed'",
        "v is distinct from gateway_delivery_expected('order_item',e->>'id',e) then raise exception 'Dispatch order counters changed'",
      ],
    ];
    for (const [from, to] of replacements) {
      if (!sql.includes(from)) throw Error("Unknown dispatch guard version");
      sql = sql.replace(from, to);
    }
    await trx.raw(sql);
  }
  if (!options.upgrade)
    for (const table of [
      "merchant_order_delivery",
      "fulfillment",
      "order_item",
      "order_fulfillment",
      "fulfillment_item",
    ]) {
      await trx.raw(
        `create constraint trigger gateway_delivery_check after insert or update or delete on ?? deferrable initially deferred for each row execute function gateway_assert_delivery();create trigger gateway_delivery_no_truncate before truncate on ?? for each statement execute function merchant_order_operation_guard()`,
        [table, table],
      );
    }
  if (options.upgrade)
    await trx.raw(
      "update fulfillment set delivered_at=delivered_at where id in (select e->>'id' from merchant_order_delivery d,jsonb_array_elements(coalesce(d.effect->'fulfillments',jsonb_build_array(d.effect->'fulfillment'))) e)",
    );
}
