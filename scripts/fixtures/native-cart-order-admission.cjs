// SCRATCH ONLY. Cart-derived commit guard experiment, not a production migration.
module.exports = async function install({
  db,
  cartId,
  expected,
  input,
  orderService,
}) {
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
  const pick = (r, keys) => `probe_cq_pick(${r},${arr(keys)})`;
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
    `coalesce((select jsonb_agg(${pick("to_jsonb(t)", ["description", "tax_rate_id", "code", "provider_id", "metadata", "data"])} || jsonb_build_object('rate',probe_cq_decimal(to_jsonb(t),'rate'))) from ${table} t where t.${fk}=${id} and t.deleted_at is null),'[]'::jsonb)`;
  const adjustments = (table, fk, id) =>
    `coalesce((select jsonb_agg(${pick("to_jsonb(t)", ["code", "description", "promotion_id", "provider_id", "is_tax_inclusive"])} || jsonb_build_object('is_tax_inclusive',coalesce((to_jsonb(t)->>'is_tax_inclusive')::boolean,false),'amount',probe_cq_decimal(to_jsonb(t),'amount'))) from ${table} t where t.${fk}=${id} and t.deleted_at is null),'[]'::jsonb)`;
  await db.raw(`
 create table probe_cq_admission(id text primary key,cart_id text not null unique references probe_cart_freeze(cart_id),expected jsonb not null,order_id text unique references "order"(id) deferrable initially deferred);
 create function probe_cq_pick(r jsonb, keys text[]) returns jsonb language sql immutable as $$ select jsonb_object_agg(k,coalesce(r->k,'null'::jsonb)) from unnest(keys) k $$;
 create function probe_cq_decimal(r jsonb,k text) returns text language plpgsql immutable as $$
 declare n numeric; raw_value jsonb;
 begin
  n:=(r->>k)::numeric;raw_value:=r->('raw_'||k);
  if raw_value is not null and raw_value<>'null'::jsonb and ((raw_value->>'value') is null or (raw_value->>'value')::numeric is distinct from n) then raise exception 'Cart-derived raw amount mismatch'; end if;
  return trim_scale(n)::text;
 end $$;
 create function probe_cq_sort_array(v jsonb) returns jsonb language sql immutable as $$ select coalesce(jsonb_agg(e order by e::text),'[]'::jsonb) from jsonb_array_elements(v) e $$;
 create function probe_cq_normalize(v jsonb) returns jsonb language sql immutable as $$
 select v || jsonb_build_object(
 'items',probe_cq_sort_array((select coalesce(jsonb_agg(i || jsonb_build_object('tax_lines',probe_cq_sort_array(i->'tax_lines'),'adjustments',probe_cq_sort_array(i->'adjustments'))),'[]'::jsonb) from jsonb_array_elements(v->'items') i)),
 'shipping_methods',probe_cq_sort_array((select coalesce(jsonb_agg(i || jsonb_build_object('tax_lines',probe_cq_sort_array(i->'tax_lines'),'adjustments',probe_cq_sort_array(i->'adjustments'))),'[]'::jsonb) from jsonb_array_elements(v->'shipping_methods') i)),
 'credit_lines',probe_cq_sort_array(v->'credit_lines')) $$;
 create function probe_cq_order(target text) returns jsonb language sql as $$
 select probe_cq_normalize(jsonb_build_object(
 'version','cart-order-quote-v1',
 'header',${pick("to_jsonb(o)", ["currency_code", "email", "region_id", "customer_id", "sales_channel_id", "locale"])},
 'totals',jsonb_build_object('total',(select probe_cq_decimal(s.totals,'original_order_total') from order_summary s where s.order_id=o.id and s.deleted_at is null order by s.version limit 1)),
 'shipping_address',(select ${pick("to_jsonb(a)", ["first_name", "last_name", "company", "address_1", "address_2", "city", "province", "postal_code", "country_code", "phone", "metadata"])} from order_address a where a.id=o.shipping_address_id and a.deleted_at is null),
 'billing_address',(select ${pick("to_jsonb(a)", ["first_name", "last_name", "company", "address_1", "address_2", "city", "province", "postal_code", "country_code", "phone", "metadata"])} from order_address a where a.id=o.billing_address_id and a.deleted_at is null),
 'items',coalesce((select jsonb_agg(${pick("to_jsonb(li)", fields)} || jsonb_build_object(
 'quantity',probe_cq_decimal(to_jsonb(oi),'quantity'),'unit_price',probe_cq_decimal(to_jsonb(li),'unit_price'),'compare_at_unit_price',probe_cq_decimal(to_jsonb(li),'compare_at_unit_price'),
 'tax_lines',${taxes("order_line_item_tax_line", "item_id", "li.id")},'adjustments',${adjustments("order_line_item_adjustment", "item_id", "li.id")}))
 from order_item oi join order_line_item li on li.id=oi.item_id where oi.order_id=o.id and oi.deleted_at is null and li.deleted_at is null),'[]'::jsonb),
 'shipping_methods',coalesce((select jsonb_agg(${pick("to_jsonb(sm)", ["name", "shipping_option_id", "description", "is_tax_inclusive", "metadata", "data"])} || jsonb_build_object('amount',probe_cq_decimal(to_jsonb(sm),'amount'),
 'tax_lines',${taxes("order_shipping_method_tax_line", "shipping_method_id", "sm.id")},'adjustments',${adjustments("order_shipping_method_adjustment", "shipping_method_id", "sm.id")}))
 from order_shipping os join order_shipping_method sm on sm.id=os.shipping_method_id where os.order_id=o.id and os.deleted_at is null and sm.deleted_at is null),'[]'::jsonb),
 'credit_lines',coalesce((select jsonb_agg(${pick("to_jsonb(c)", ["reference", "reference_id", "metadata"])} || jsonb_build_object('amount',probe_cq_decimal(to_jsonb(c),'amount'))) from order_credit_line c where c.order_id=o.id and c.deleted_at is null),'[]'::jsonb)
 )) from "order" o where o.id=target and o.deleted_at is null $$;
 create function probe_cq_bind() returns trigger language plpgsql as $$ declare evidence probe_cq_admission%rowtype; begin
  if TG_OP='INSERT' then
   if not coalesce(NEW.metadata ? 'probe_cart_quote',false) then return NEW; end if;
   select * into evidence from probe_cq_admission where id=NEW.metadata->>'probe_cart_quote' for update;
   if not FOUND or evidence.order_id is not null then raise exception 'Cart-derived admission unavailable'; end if;
   update probe_cq_admission set order_id=NEW.id where id=evidence.id;
  else
   if exists(select 1 from probe_cq_admission where order_id=OLD.id) then
    if TG_OP='DELETE' then raise exception 'Cart-derived identity immutable'; end if;
    if NEW.id is distinct from OLD.id or NEW.deleted_at is not null or NEW.metadata is distinct from OLD.metadata then raise exception 'Cart-derived identity immutable'; end if;
   elsif TG_OP='UPDATE' and coalesce(NEW.metadata ? 'probe_cart_quote',false) then raise exception 'Cart-derived identity immutable'; end if;
  end if;
  if TG_OP='DELETE' then return OLD; end if;return NEW;
 end $$;
 create trigger probe_cq_bind before insert or update or delete on "order" for each row execute function probe_cq_bind();
 create function probe_cq_evidence() returns trigger language plpgsql as $$ begin
  if TG_OP in ('DELETE','TRUNCATE') then raise exception 'Cart-derived evidence immutable'; end if;
  if NEW.id is distinct from OLD.id or NEW.cart_id is distinct from OLD.cart_id or NEW.expected is distinct from OLD.expected or OLD.order_id is not null or NEW.order_id is null then raise exception 'Cart-derived evidence immutable'; end if;
  return NEW;
 end $$;
 create trigger probe_cq_evidence before update or delete on probe_cq_admission for each row execute function probe_cq_evidence();
 create trigger probe_cq_evidence_truncate before truncate on probe_cq_admission for each statement execute function probe_cq_evidence();
 create function probe_cq_check() returns trigger language plpgsql as $$ declare evidence probe_cq_admission%rowtype; begin
  if current_setting('transaction_isolation')<>'read committed' then raise exception 'Cart-derived isolation unsupported'; end if;
  -- Full scan deliberately retained for the disposable proof only.
  for evidence in select * from probe_cq_admission where order_id is not null order by id for update loop
   if probe_cq_normalize(evidence.expected) is distinct from probe_cq_order(evidence.order_id) then raise exception 'Cart-derived quote mismatch'; end if;
   if exists(select 1 from order_item oi join order_line_item li on li.id=oi.item_id where oi.order_id=evidence.order_id and (oi.unit_price is not null and oi.unit_price<>li.unit_price or oi.compare_at_unit_price is distinct from li.compare_at_unit_price and oi.compare_at_unit_price is not null)) then raise exception 'Cart-derived override mismatch'; end if;
   if exists(select 1 from order_summary s where s.order_id=evidence.order_id and (s.deleted_at is not null or probe_cq_decimal(s.totals,'current_order_total') is distinct from evidence.expected->'totals'->>'total' or probe_cq_decimal(s.totals,'original_order_total') is distinct from evidence.expected->'totals'->>'total')) then raise exception 'Cart-derived summary mismatch'; end if;
  end loop;return null;
 end $$;
 create function probe_cq_no_truncate() returns trigger language plpgsql as $$ begin if exists(select 1 from probe_cq_admission) then raise exception 'Cart-derived truncate forbidden'; end if; return null; end $$;
 `);
  for (const table of tables)
    await db.raw(
      `create constraint trigger probe_cq_check after insert or update or delete on "${table}" deferrable initially deferred for each row execute function probe_cq_check(); create trigger probe_cq_no_truncate before truncate on "${table}" for each statement execute function probe_cq_no_truncate();`,
    );
  const admitted = { ...expected, totals: { total: expected.totals.total } };
  await db("probe_cq_admission").insert({
    id: "cart_quote_admission",
    cart_id: cartId,
    expected: JSON.stringify(admitted),
  });
  const create = (change = {}) =>
    orderService.createOrders({
      ...input,
      ...change,
      metadata: { probe_cart_quote: "cart_quote_admission" },
    });
  return {
    create,
    async cleanup() {
      for (const table of tables)
        await db.raw(
          `drop trigger probe_cq_check on "${table}"; drop trigger probe_cq_no_truncate on "${table}";`,
        );
      await db.raw(
        'drop trigger probe_cq_bind on "order"; drop function probe_cq_bind(); drop function probe_cq_no_truncate(); drop function probe_cq_check(); drop table probe_cq_admission; drop function probe_cq_evidence(); drop function probe_cq_order(text); drop function probe_cq_normalize(jsonb); drop function probe_cq_sort_array(jsonb); drop function probe_cq_decimal(jsonb,text); drop function probe_cq_pick(jsonb,text[]);',
      );
    },
  };
};
