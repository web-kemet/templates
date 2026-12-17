import type { Knex } from "@medusajs/framework/mikro-orm/knex";
/** Explicit post-native-schema setup; no startup/HTTP installation or activation. */
export async function installNativeAdmissionOrderGuards(
  db: Knex.Transaction,
): Promise<void> {
  if (db?.isTransaction !== true)
    throw Error("Order guard installation requires transaction");
  const tables = [
    "order",
    "order_address",
    "order_summary",
    "order_item",
    "order_line_item",
    "order_line_item_tax_line",
    "order_line_item_adjustment",
    "order_shipping",
    "order_shipping_method",
    "order_shipping_method_tax_line",
    "order_shipping_method_adjustment",
    "order_credit_line",
  ];
  const quoted = (s) => `'${s}'`;
  const arr = (keys) => `array[${keys.map(quoted).join(",")}]::text[]`;
  const pick = (r, keys) => `gateway_oq_pick(${r},${arr(keys)})`;
  const fields = [
    "title",
    "subtitle",
    "thumbnail",
    "product_id",
    "product_title",
    "product_description",
    "product_subtitle",
    "product_type",
    "product_type_id",
    "product_collection",
    "product_handle",
    "variant_id",
    "variant_sku",
    "variant_barcode",
    "variant_title",
    "is_tax_inclusive",
    "is_discountable",
    "is_custom_price",
    "is_giftcard",
    "requires_shipping",
    "variant_option_values",
    "metadata",
  ];
  const taxes = (table, fk, id) =>
    `coalesce((select jsonb_agg(${pick("to_jsonb(t)", ["description", "tax_rate_id", "code", "provider_id", "metadata", "data"])} || jsonb_build_object('rate',gateway_oq_decimal(to_jsonb(t),'rate'))) from ${table} t where t.${fk}=${id} and t.deleted_at is null),'[]'::jsonb)`;
  const adjustments = (table, fk, id) =>
    `coalesce((select jsonb_agg(${pick("to_jsonb(t)", ["code", "description", "promotion_id", "provider_id", "is_tax_inclusive"])} || jsonb_build_object('is_tax_inclusive',coalesce((to_jsonb(t)->>'is_tax_inclusive')::boolean,false),'amount',gateway_oq_decimal(to_jsonb(t),'amount'))) from ${table} t where t.${fk}=${id} and t.deleted_at is null),'[]'::jsonb)`;

  await db.raw(
    `lock table gateway_order_admission,gateway_admission_freeze,gateway_admission_order,order_cart,${tables.map((t) => `"${t}"`).join(",")} in access exclusive mode`,
  );
  if (await db("gateway_order_admission").first())
    throw Error("Cannot install order guards after admission history exists");
  await db.raw(`
 alter table gateway_admission_order add constraint gateway_admission_native_order_fk foreign key(order_id) references "order"(id) on delete restrict deferrable initially deferred;
 create view gateway_native_order_authority as select j.id,j.cart_id,(j.quote || jsonb_build_object('totals',jsonb_build_object('total',j.quote->'totals'->'total'))) as expected,b.order_id from gateway_order_admission j join gateway_admission_freeze f on f.admission_id=j.id left join gateway_admission_order b on b.admission_id=j.id;
 create function gateway_oq_pick(r jsonb, keys text[]) returns jsonb language sql immutable as $$ select jsonb_object_agg(k,coalesce(r->k,'null'::jsonb)) from unnest(keys) k $$;
 create function gateway_oq_decimal(r jsonb,k text) returns text language plpgsql immutable as $$
 declare n numeric; raw_value jsonb;
 begin
  n:=(r->>k)::numeric;raw_value:=r->('raw_'||k);
  if raw_value is not null and raw_value<>'null'::jsonb and ((raw_value->>'value') is null or (raw_value->>'value')::numeric is distinct from n) then raise exception 'Admission order raw amount mismatch'; end if;
  return trim_scale(n)::text;
 end $$;
 create function gateway_oq_sort_array(v jsonb) returns jsonb language sql immutable as $$ select coalesce(jsonb_agg(e order by e::text),'[]'::jsonb) from jsonb_array_elements(v) e $$;
 create function gateway_oq_normalize(v jsonb) returns jsonb language sql immutable as $$
 select v || jsonb_build_object(
 'items',gateway_oq_sort_array((select coalesce(jsonb_agg(i || jsonb_build_object('tax_lines',gateway_oq_sort_array(i->'tax_lines'),'adjustments',gateway_oq_sort_array(i->'adjustments'))),'[]'::jsonb) from jsonb_array_elements(v->'items') i)),
 'shipping_methods',gateway_oq_sort_array((select coalesce(jsonb_agg(i || jsonb_build_object('tax_lines',gateway_oq_sort_array(i->'tax_lines'),'adjustments',gateway_oq_sort_array(i->'adjustments'))),'[]'::jsonb) from jsonb_array_elements(v->'shipping_methods') i)),
 'credit_lines',gateway_oq_sort_array(v->'credit_lines')) $$;
 create function gateway_oq_order(target text) returns jsonb language sql as $$
 select gateway_oq_normalize(jsonb_build_object(
 'version','cart-order-quote-v1',
 'header',${pick("to_jsonb(o)", ["currency_code", "email", "region_id", "customer_id", "sales_channel_id", "locale"])},
 'totals',jsonb_build_object('total',(select gateway_oq_decimal(s.totals,'original_order_total') from order_summary s where s.order_id=o.id and s.deleted_at is null order by s.version limit 1)),
 'shipping_address',(select ${pick("to_jsonb(a)", ["first_name", "last_name", "company", "address_1", "address_2", "city", "province", "postal_code", "country_code", "phone", "metadata"])} from order_address a where a.id=o.shipping_address_id and a.deleted_at is null),
 'billing_address',(select ${pick("to_jsonb(a)", ["first_name", "last_name", "company", "address_1", "address_2", "city", "province", "postal_code", "country_code", "phone", "metadata"])} from order_address a where a.id=o.billing_address_id and a.deleted_at is null),
 'items',coalesce((select jsonb_agg(${pick("to_jsonb(li)", fields)} || jsonb_build_object(
 'quantity',gateway_oq_decimal(to_jsonb(oi),'quantity'),'unit_price',gateway_oq_decimal(to_jsonb(li),'unit_price'),'compare_at_unit_price',gateway_oq_decimal(to_jsonb(li),'compare_at_unit_price'),
 'tax_lines',${taxes("order_line_item_tax_line", "item_id", "li.id")},'adjustments',${adjustments("order_line_item_adjustment", "item_id", "li.id")}))
 from order_item oi join order_line_item li on li.id=oi.item_id where oi.order_id=o.id and oi.deleted_at is null and li.deleted_at is null),'[]'::jsonb),
 'shipping_methods',coalesce((select jsonb_agg(${pick("to_jsonb(sm)", ["name", "shipping_option_id", "description", "is_tax_inclusive", "metadata", "data"])} || jsonb_build_object('amount',gateway_oq_decimal(to_jsonb(sm),'amount'),
 'tax_lines',${taxes("order_shipping_method_tax_line", "shipping_method_id", "sm.id")},'adjustments',${adjustments("order_shipping_method_adjustment", "shipping_method_id", "sm.id")}))
 from order_shipping os join order_shipping_method sm on sm.id=os.shipping_method_id where os.order_id=o.id and os.deleted_at is null and sm.deleted_at is null),'[]'::jsonb),
 'credit_lines',coalesce((select jsonb_agg(${pick("to_jsonb(c)", ["reference", "reference_id", "metadata"])} || jsonb_build_object('amount',gateway_oq_decimal(to_jsonb(c),'amount'))) from order_credit_line c where c.order_id=o.id and c.deleted_at is null),'[]'::jsonb)
 )) from "order" o where o.id=target and o.deleted_at is null $$;

 create function gateway_bind_admission_order() returns trigger language plpgsql as $$
 declare admission gateway_order_admission%rowtype;
 begin
  if TG_OP='INSERT' then
   if not coalesce(NEW.metadata ? 'gateway_admission_id',false) then return NEW; end if;
   select * into admission from gateway_order_admission where id=NEW.metadata->>'gateway_admission_id' for update;
   if not FOUND or not exists(select 1 from gateway_admission_freeze where admission_id=admission.id) or exists(select 1 from gateway_admission_order where admission_id=admission.id) then raise exception 'Admission order already bound or unavailable'; end if;
   insert into gateway_admission_order(admission_id,order_id) values(admission.id,NEW.id);
  else
   if exists(select 1 from gateway_admission_order where order_id=OLD.id) then
    if TG_OP='DELETE' then raise exception 'Admission native identity immutable'; end if;
    if NEW.id is distinct from OLD.id or NEW.deleted_at is not null or NEW.metadata is distinct from OLD.metadata then raise exception 'Admission native identity immutable'; end if;
   elsif TG_OP='UPDATE' and coalesce(NEW.metadata ? 'gateway_admission_id',false) then raise exception 'Cannot attach admission to existing order'; end if;
  end if;
  if TG_OP='DELETE' then return OLD; end if;return NEW;
 end $$;
 create trigger gateway_bind_admission_order before insert or update or delete on "order" for each row execute function gateway_bind_admission_order();
 create function gateway_admission_link_guard() returns trigger language plpgsql as $$
 declare protected gateway_native_order_authority%rowtype;
 begin
  if TG_OP<>'INSERT' then
   if exists(select 1 from gateway_native_order_authority where cart_id=OLD.cart_id or order_id=OLD.order_id) then
    if TG_OP='DELETE' then raise exception 'Admission cart order link immutable'; end if;
    if NEW.cart_id is distinct from OLD.cart_id or NEW.order_id is distinct from OLD.order_id or NEW.id is distinct from OLD.id or NEW.deleted_at is not null then raise exception 'Admission cart order link immutable'; end if;
   end if;
  end if;
  if TG_OP<>'DELETE' then
   for protected in select * from gateway_native_order_authority where cart_id=NEW.cart_id or order_id=NEW.order_id loop
    perform 1 from gateway_order_admission where id=protected.id for update;
    if protected.order_id is null or protected.order_id<>NEW.order_id or protected.cart_id<>NEW.cart_id or NEW.deleted_at is not null then raise exception 'Admission cart order link mismatch'; end if;
    if exists(select 1 from order_cart where (cart_id=NEW.cart_id or order_id=NEW.order_id) and id<>NEW.id) then raise exception 'Admission cart order duplicate link'; end if;
   end loop;
  end if;
  if TG_OP='DELETE' then return OLD; end if;return NEW;
 end $$;
 create trigger gateway_admission_link_guard before insert or update or delete on order_cart for each row execute function gateway_admission_link_guard();
 create function gateway_create_admission_link() returns trigger language plpgsql as $$
 declare admission gateway_order_admission%rowtype;
 begin
  if coalesce(NEW.metadata ? 'gateway_admission_id',false) then
   select * into admission from gateway_order_admission where id=NEW.metadata->>'gateway_admission_id';
   if not FOUND then raise exception 'Admission unavailable for link'; end if;
   insert into order_cart(id,cart_id,order_id) values('ordcart_'||encode(sha256(convert_to(admission.id,'UTF8')),'hex'),admission.cart_id,NEW.id);
  end if;
  return NEW;
 end $$;
 create trigger gateway_create_admission_link after insert on "order" for each row execute function gateway_create_admission_link();
 create function gateway_oq_check() returns trigger language plpgsql as $$ declare evidence gateway_native_order_authority%rowtype; begin
  if current_setting('transaction_isolation')<>'read committed' then raise exception 'Admission order isolation unsupported'; end if;
  -- Conservative full scan; production throughput and writer-role acceptance remain gated.
  for evidence in select * from gateway_native_order_authority where order_id is not null order by id loop
   perform 1 from gateway_order_admission where id=evidence.id for update;
   if gateway_oq_normalize(evidence.expected) is distinct from gateway_oq_order(evidence.order_id) then raise exception 'Admission order quote mismatch'; end if;
   if exists(select 1 from order_item oi join order_line_item li on li.id=oi.item_id where oi.order_id=evidence.order_id and (oi.unit_price is not null and oi.unit_price<>li.unit_price or oi.compare_at_unit_price is distinct from li.compare_at_unit_price and oi.compare_at_unit_price is not null)) then raise exception 'Admission order override mismatch'; end if;
   if exists(select 1 from order_summary s where s.order_id=evidence.order_id and (s.deleted_at is not null or gateway_oq_decimal(s.totals,'current_order_total') is distinct from evidence.expected->'totals'->>'total' or gateway_oq_decimal(s.totals,'original_order_total') is distinct from evidence.expected->'totals'->>'total')) then raise exception 'Admission order summary mismatch'; end if;
  end loop;return null;
 end $$;
 create function gateway_oq_no_truncate() returns trigger language plpgsql as $$ begin if exists(select 1 from gateway_admission_order) then raise exception 'Admission order truncate forbidden'; end if; return null; end $$;

 `);
  await db.raw(
    "create trigger gateway_order_link_no_truncate before truncate on order_cart for each statement execute function gateway_oq_no_truncate();",
  );
  for (const table of tables)
    await db.raw(
      `create constraint trigger gateway_order_quote_check after insert or update or delete on "${table}" deferrable initially deferred for each row execute function gateway_oq_check(); create trigger gateway_order_no_truncate before truncate on "${table}" for each statement execute function gateway_oq_no_truncate();`,
    );
}
