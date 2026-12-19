import type { Knex } from "@medusajs/framework/mikro-orm/knex";
/** Share the proven quantity/effect engine, never the crypto financial authority. */
export async function installConventionalShippingGuards(trx: Knex.Transaction) {
  if (trx?.isTransaction !== true) throw Error("Transaction required");
  await trx.raw(
    `select pg_advisory_xact_lock(76124101);lock table merchant_conventional_shipping,merchant_shipping_install,merchant_partial_dispatch,"order",order_item,order_line_item,order_address,order_fulfillment,fulfillment,fulfillment_item,inventory_level,reservation_item,payment,capture,refund,order_payment_collection,order_summary,order_credit_line,merchant_payment_session in access exclusive mode`,
  );
  if (await trx("merchant_shipping_install").first())
    throw Error("Conventional shipping already installed");
  const checks = await trx.raw(
    "select count(*)::integer n from pg_trigger where not tgisinternal and tgenabled='O' and tgname in ('gateway_partial_dispatch_check','gateway_refund_effect_check')",
  );
  if (checks.rows[0].n !== 25)
    throw Error("Active partial dispatch and full refund guards required");
  await trx.raw(`
    create function merchant_shipping_payment(target text) returns jsonb language plpgsql as $$
    declare o "order"%rowtype;p payment%rowtype;pin merchant_payment_session%rowtype;s jsonb;g text;
    begin
      select * into o from "order" where id=target and deleted_at is null;
      if o.id is null or o.status<>'pending' or o.version<>1 or exists(select 1 from gateway_admission_order where order_id=target) then return null;end if;
      if (select count(*) from order_payment_collection where order_id=target and deleted_at is null)<>1 then return null;end if;
      select pay.* into p from payment pay join order_payment_collection l on l.payment_collection_id=pay.payment_collection_id where l.order_id=target and l.deleted_at is null and pay.deleted_at is null;
      if p.id is null or p.amount<=0 or p.captured_at is null or p.canceled_at is not null or p.currency_code<>o.currency_code or p.currency_code not in ('usd','eur','sar','try','gbp') or (select count(*) from payment where payment_collection_id=p.payment_collection_id)<>1 or exists(select 1 from refund where payment_id=p.id) or (select coalesce(sum(amount),0) from capture where payment_id=p.id and deleted_at is null)<>p.amount then return null;end if;
      g:=case p.provider_id when 'pp_stripe_stripe' then 'stripe' when 'pp_moyasar_moyasar' then 'moyasar' when 'pp_iyzico_iyzico' then 'iyzico' else null end;
      select * into pin from merchant_payment_session where session_id=p.payment_session_id and gateway=g and environment='test';
      if pin.session_id is null or p.data->>'merchant_session_id' is distinct from p.payment_session_id or lower(pin.currency)<>p.currency_code or pin.amount_minor::numeric<>p.amount*100 then return null;end if;
      select totals into s from order_summary where order_id=target and version=o.version and deleted_at is null;
      if (select count(*) from order_summary where order_id=target)<>1 or (s->>'paid_total')::numeric is distinct from p.amount or (s->>'transaction_total')::numeric is distinct from p.amount or (s->>'current_order_total')::numeric is distinct from p.amount or (s->>'refunded_total')::numeric is distinct from 0 or (s->>'pending_difference')::numeric is distinct from 0 or exists(select 1 from order_credit_line where order_id=target) then return null;end if;
      return jsonb_build_object('payment',to_jsonb(p),'pin',to_jsonb(pin),'summary',s,'quote',gateway_oq_order(target),
        'captures',(select jsonb_agg(to_jsonb(c) order by id) from capture c where payment_id=p.id),
        'links',(select jsonb_agg(to_jsonb(l) order by id) from order_payment_collection l where order_id=target));
    end $$;
    create view merchant_shipping_accounting as
      select order_id,admission_id,completed_at from gateway_admission_accounting
      union all select order_id,id as admission_id,completed_at from merchant_conventional_shipping
      union all select o.id,'mshc_'||encode(sha256(convert_to(o.id,'UTF8')),'hex'),o.created_at from "order" o
        where o.deleted_at is null and o.status='pending' and o.version=1 and not exists(select 1 from gateway_admission_order a where a.order_id=o.id)
          and not exists(select 1 from merchant_conventional_shipping b where b.order_id=o.id)
          and exists(select 1 from order_payment_collection l join payment p on p.payment_collection_id=l.payment_collection_id join merchant_payment_session pin on pin.session_id=p.payment_session_id where l.order_id=o.id and l.deleted_at is null and p.deleted_at is null and p.captured_at is not null and p.canceled_at is null and pin.environment='test');
    create view merchant_shipping_inventory as
      select id,admission_id,line_item_id,inventory_item_id,reservation_id,location_id,quantity from gateway_admission_inventory
      union all select i.id,b.id,i.line_item_id,i.inventory_item_id,i.reservation_id,i.location_id,i.quantity from merchant_conventional_shipping b,
        jsonb_to_recordset(b.inventory) as i(id text,line_item_id text,inventory_item_id text,reservation_id text,location_id text,quantity numeric)
      union all select 'mshi_'||encode(sha256(convert_to(r.id,'UTF8')),'hex'),a.admission_id,oi.item_id,r.inventory_item_id,r.id,r.location_id,r.quantity
        from merchant_shipping_accounting a join "order" o on o.id=a.order_id join order_item oi on oi.order_id=o.id join reservation_item r on r.line_item_id=oi.item_id
        where a.admission_id like 'mshc_%' and not exists(select 1 from merchant_conventional_shipping b where b.order_id=o.id) and r.deleted_at is null;
    create function merchant_assert_shipping_accounting(target text) returns void language plpgsql as $$
    declare b merchant_conventional_shipping%rowtype;v jsonb;expected jsonb;oid text;
    begin
      if target not like 'mshc_%' then perform gateway_assert_admission_accounting(target);return;end if;
      select * into b from merchant_conventional_shipping where id=target;
      if b.id is null then
        select order_id into oid from merchant_shipping_accounting where admission_id=target;
        if oid is null or merchant_shipping_payment(oid) is null then raise exception 'Original captured merchant payment required';end if;return;
      end if;
      if (select count(*) from order_summary where order_id=b.order_id)<>1 or (select count(*) from payment where payment_collection_id=b.funding->'payment'->>'payment_collection_id')<>1 then raise exception 'Shipping accounting graph changed';end if;
      select to_jsonb(p) into v from payment p where id=b.funding->'payment'->>'id';if v is distinct from b.funding->'payment' then raise exception 'Shipping original payment changed';end if;
      select to_jsonb(p) into v from merchant_payment_session p where session_id=b.funding->'pin'->>'session_id';if v is distinct from b.funding->'pin' then raise exception 'Shipping original account binding changed';end if;
      if (select jsonb_agg(to_jsonb(c) order by id) from capture c where payment_id=b.funding->'payment'->>'id') is distinct from b.funding->'captures' or (select jsonb_agg(to_jsonb(l) order by id) from order_payment_collection l where order_id=b.order_id) is distinct from b.funding->'links' then raise exception 'Shipping capture or payment links changed';end if;
      v:=gateway_oq_order(b.order_id);expected:=b.funding->'quote';
      if exists(select 1 from merchant_order_refund_effect where order_id=b.order_id) then v:=jsonb_set(v,'{credit_lines}','[]'::jsonb);end if;
      if v is distinct from expected then raise exception 'Shipping original quote changed';end if;
      if not exists(select 1 from merchant_order_refund where order_id=b.order_id) then
        if (select totals from order_summary where order_id=b.order_id and version=1 and deleted_at is null) is distinct from b.funding->'summary' or exists(select 1 from refund where payment_id=b.funding->'payment'->>'id') then raise exception 'Shipping original accounting changed';end if;
      end if;
    end $$;
    create function merchant_conventional_shipping_begin() returns trigger language plpgsql as $$
    declare v jsonb;
    begin
      perform pg_advisory_xact_lock(76124101);
      if NEW.actor_id !~ '^user_[A-Za-z0-9]+$' or exists(select 1 from gateway_admission_order where order_id=NEW.order_id) or exists(select 1 from order_fulfillment where order_id=NEW.order_id) then raise exception 'Untouched original merchant order required';end if;
      NEW.funding:=merchant_shipping_payment(NEW.order_id);if NEW.funding is null then raise exception 'Original captured merchant payment required';end if;
      NEW.id:='mshc_'||encode(sha256(convert_to(NEW.order_id,'UTF8')),'hex');NEW.created_at:=clock_timestamp();select created_at into NEW.completed_at from "order" where id=NEW.order_id;
      select jsonb_agg(to_jsonb(i) order by id) into v from merchant_shipping_inventory i where admission_id=NEW.id;
      if v is null or jsonb_array_length(v) not between 1 and 100 then raise exception 'Original native reservations required';end if;NEW.inventory:=v;return NEW;
    end $$;
    drop trigger merchant_conventional_shipping_begin on merchant_conventional_shipping;
    create trigger merchant_conventional_shipping_begin before insert on merchant_conventional_shipping for each row execute function merchant_conventional_shipping_begin();
    create function merchant_shipping_inventory_guard() returns trigger language plpgsql as $$
    declare floor_quantity numeric;
    begin
      if exists(select 1 from merchant_conventional_shipping b,jsonb_array_elements(b.inventory) i where i->>'inventory_item_id'=OLD.inventory_item_id and i->>'location_id'=OLD.location_id) then
        if TG_OP='DELETE' then raise exception 'Shipping protected inventory level';end if;
        if exists(select 1 from merchant_partial_dispatch d,jsonb_array_elements(d.effect->'levels') level where d.transaction_id=txid_current() and level->'before'=to_jsonb(OLD) and level->'after'=to_jsonb(NEW)) then return NEW;end if;
        select coalesce(sum(r.quantity),0) into floor_quantity from reservation_item r join (
          select reservation_id from gateway_admission_inventory union select i->>'reservation_id' from merchant_conventional_shipping b,jsonb_array_elements(b.inventory) i
        ) protected on protected.reservation_id=r.id where r.inventory_item_id=OLD.inventory_item_id and r.location_id=OLD.location_id and r.deleted_at is null;
        if NEW.id is distinct from OLD.id or NEW.inventory_item_id is distinct from OLD.inventory_item_id or NEW.location_id is distinct from OLD.location_id or NEW.deleted_at is not null or NEW.reserved_quantity<floor_quantity or NEW.reserved_quantity<0 or NEW.stocked_quantity<NEW.reserved_quantity or (NEW.raw_reserved_quantity->>'value')::numeric is distinct from NEW.reserved_quantity or (NEW.raw_stocked_quantity->>'value')::numeric is distinct from NEW.stocked_quantity then raise exception 'Shipping protected inventory floor';end if;
      end if;
      if TG_OP='DELETE' then return OLD;end if;return NEW;
    end $$;
    create trigger merchant_shipping_inventory_level_guard before update or delete on inventory_level for each row execute function merchant_shipping_inventory_guard();
    create trigger merchant_shipping_inventory_no_truncate before truncate on inventory_level for each statement execute function merchant_order_operation_guard();
    create function merchant_assert_conventional_shipping() returns trigger language plpgsql as $$
    declare b merchant_conventional_shipping%rowtype;
    begin
      for b in select * from merchant_conventional_shipping loop
        perform merchant_assert_shipping_accounting(b.id);
        if not exists(select 1 from merchant_partial_dispatch where order_id=b.order_id) then raise exception 'Shipping enrollment requires committed shipment effects';end if;
      end loop;return null;
    end $$;
  `);
  // Upgrade the existing bounded effect engine without rewriting any existing shipment/history row.
  for (const name of [
    "gateway_partial_snapshot(text)",
    "gateway_partial_begin()",
    "gateway_assert_partial_dispatch()",
  ]) {
    const { rows } = await trx.raw(
      "select pg_get_functiondef(to_regprocedure(?)) definition",
      [name],
    );
    let sql: string = rows[0]?.definition || "";
    if (
      !sql.includes("gateway_admission_accounting") ||
      sql.includes("merchant_shipping_accounting")
    )
      throw Error("Known admission partial-shipping functions required");
    sql = sql
      .replaceAll(
        "gateway_admission_accounting",
        "merchant_shipping_accounting",
      )
      .replaceAll("gateway_admission_inventory", "merchant_shipping_inventory")
      .replaceAll(
        "gateway_assert_admission_accounting",
        "merchant_assert_shipping_accounting",
      );
    if (name.startsWith("gateway_partial_snapshot")) {
      sql = sql.replace(
        "      perform merchant_assert_shipping_accounting(a.admission_id);",
        "      if a.admission_id like 'mshc_%' and merchant_shipping_payment(target) is null then return null;end if;\n      perform merchant_assert_shipping_accounting(a.admission_id);",
      );
      const marker = "s:=jsonb_build_object('order',to_jsonb(o),";
      if (!sql.includes(marker))
        throw Error("Known shipping snapshot required");
      sql = sql.replace(
        marker,
        "s:=jsonb_build_object('merchant_funding',case when a.admission_id like 'mshc_%' then merchant_shipping_payment(target) else null end,'order',to_jsonb(o),",
      );
    }
    await trx.raw(sql);
  }
  for (const table of [
    "merchant_conventional_shipping",
    "payment",
    "capture",
    "order_payment_collection",
    "merchant_payment_session",
    "order_summary",
    "order_credit_line",
    "order_line_item",
    "order_address",
  ]) {
    await trx.raw(
      `create constraint trigger merchant_conventional_shipping_check after insert or update or delete on ?? deferrable initially deferred for each row execute function merchant_assert_conventional_shipping();create trigger merchant_conventional_shipping_no_truncate before truncate on ?? for each statement execute function merchant_order_operation_guard()`,
      [table, table],
    );
  }
  await trx("merchant_shipping_install").insert({ version: 1 });
}
