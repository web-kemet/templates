import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Derive bounded original paid allocations; no provider activation or rewriting financial history. */
export class Migration20261224010100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
 alter table merchant_partial_refund add column refund_shipping boolean not null default false;
 alter table merchant_partial_refund add column shipping_amount numeric not null default 0 check(shipping_amount>=0);
 create function merchant_refund_component_minor(component jsonb) returns numeric language plpgsql immutable as $$
 declare price numeric;quantity numeric;rate numeric:=0;discount numeric:=0;paid numeric;x jsonb;value numeric;
 begin
  price:=(component->>'unit_price')::numeric;quantity:=(component->>'quantity')::numeric;
  if price is null or quantity is null or price<0 or price>90071992547409.91 or quantity<1 or quantity>1000000 or quantity<>trunc(quantity) or price::text in ('NaN','Infinity','-Infinity') then raise exception 'Invalid original component';end if;
  if jsonb_typeof(component->'tax_lines') is distinct from 'array' or jsonb_typeof(component->'adjustments') is distinct from 'array' or jsonb_array_length(component->'tax_lines')>100 or jsonb_array_length(component->'adjustments')>100 then raise exception 'Bounded original adjustments required';end if;
  for x in select * from jsonb_array_elements(component->'tax_lines') loop
   value:=(x->>'rate')::numeric;if value is null or value<0 or value>100 or value::text='NaN' then raise exception 'Invalid tax rate';end if;rate:=rate+value/100;
  end loop;
  if rate>1 then raise exception 'Tax rate outside supported bounds';end if;
  for x in select * from jsonb_array_elements(component->'adjustments') loop
   value:=(x->>'amount')::numeric;if value is null or value<0 or value>90071992547409.91 or value::text='NaN' then raise exception 'Invalid discount';end if;
   discount:=discount+case when coalesce((x->>'is_tax_inclusive')::boolean,false) then value else value*(1+rate) end;
  end loop;
  paid:=(case when coalesce((component->>'is_tax_inclusive')::boolean,false) then price*quantity else price*quantity*(1+rate) end)-discount;
  if paid<0 or paid*100<>trunc(paid*100) or paid*100>9007199254740991 then raise exception 'Original paid component requires exact minor units';end if;
  return paid*100;
 end $$;
 create function merchant_refund_lines(target text) returns table(line_item_id text,quantity numeric,shipped_quantity numeric,net_minor numeric) language sql stable as $$
 select l.id,i.quantity,i.shipped_quantity,merchant_refund_component_minor(jsonb_build_object('unit_price',l.unit_price,'quantity',i.quantity,'is_tax_inclusive',l.is_tax_inclusive,
 'tax_lines',coalesce((select jsonb_agg(jsonb_build_object('rate',t.rate)) from order_line_item_tax_line t where t.item_id=l.id and t.deleted_at is null),'[]'::jsonb),
 'adjustments',coalesce((select jsonb_agg(jsonb_build_object('amount',a.amount,'is_tax_inclusive',coalesce((to_jsonb(a)->>'is_tax_inclusive')::boolean,false))) from order_line_item_adjustment a where a.item_id=l.id and a.deleted_at is null),'[]'::jsonb)))
 from order_item i join order_line_item l on l.id=i.item_id where i.order_id=target and i.version=1 and i.deleted_at is null and l.deleted_at is null
 and (l.raw_unit_price->>'value')::numeric=l.unit_price and (i.raw_quantity->>'value')::numeric=i.quantity $$;
 create function merchant_refund_shipping_minor(quote jsonb) returns numeric language sql immutable as $$
 select coalesce(sum(merchant_refund_component_minor(x||jsonb_build_object('unit_price',x->'amount','quantity',1))),0) from jsonb_array_elements(quote->'shipping_methods') x $$;
 create function merchant_refund_allocation(target text,selection jsonb,include_shipping boolean) returns jsonb language plpgsql stable as $$
 declare funding jsonb;captured numeric;shipping numeric;used_shipping numeric;used numeric;reserved numeric;total numeric:=0;n integer;line record;x jsonb;q numeric;amount numeric;items jsonb:='[]'::jsonb;
 begin
  select b.funding into funding from merchant_conventional_shipping b where b.order_id=target;
  if funding is null or jsonb_array_length(funding->'quote'->'credit_lines')<>0 or jsonb_typeof(selection) is distinct from 'array' or jsonb_array_length(selection)<1 or jsonb_array_length(selection)>100 then raise exception 'Original allocation unavailable';end if;
  if (select count(*) from merchant_refund_lines(target))<>jsonb_array_length(funding->'quote'->'items') then raise exception 'Original line precision changed';end if;
  if exists(select 1 from order_item i join order_line_item_tax_line t on t.item_id=i.item_id where i.order_id=target and i.deleted_at is null and t.deleted_at is null and coalesce((to_jsonb(t)->'raw_rate'->>'value')::numeric,t.rate) is distinct from t.rate)
   or exists(select 1 from order_item i join order_line_item_adjustment a on a.item_id=i.item_id where i.order_id=target and i.deleted_at is null and a.deleted_at is null and coalesce((to_jsonb(a)->'raw_amount'->>'value')::numeric,a.amount) is distinct from a.amount) then raise exception 'Original tax or discount precision changed';end if;
  captured:=(funding->'payment'->>'amount')::numeric*100;
  shipping:=merchant_refund_shipping_minor(funding->'quote');
  if (select coalesce(sum(net_minor),0) from merchant_refund_lines(target))+shipping<>captured or (funding->'quote'->'totals'->>'total')::numeric*100<>captured then raise exception 'Original allocations do not match captured payment';end if;
  if (select count(distinct v->>'line_item_id') from jsonb_array_elements(selection) v)<>jsonb_array_length(selection) then raise exception 'Duplicate selected line';end if;
  for x in select * from jsonb_array_elements(selection) order by value->>'line_item_id' loop
   select * into line from merchant_refund_lines(target) l where l.line_item_id=x->>'line_item_id';
   q:=(x->>'quantity')::numeric;
   if line.line_item_id is null or q is null or q<1 or q<>trunc(q) or q>1000000 then raise exception 'Invalid selected units';end if;
   select coalesce(sum((v->>'quantity')::numeric),0),coalesce(sum((v->>'amount_minor')::numeric),0) into used,reserved from merchant_partial_refund r,jsonb_array_elements(r.items) v where r.order_id=target and v->>'line_item_id'=line.line_item_id;
   if used+q>line.quantity or reserved<>floor(line.net_minor*used/line.quantity) then raise exception 'Original units already reserved or allocation changed';end if;
   amount:=floor(line.net_minor*(used+q)/line.quantity)-reserved;
   total:=total+amount;items:=items||jsonb_build_array(jsonb_build_object('line_item_id',line.line_item_id,'quantity',q,'amount_minor',trim_scale(amount)::text));
  end loop;
  select coalesce(sum(shipping_amount),0)*100 into used_shipping from merchant_partial_refund where order_id=target;
  if include_shipping and (shipping<=0 or used_shipping<>0) then raise exception 'Shipping absent or already reserved';end if;
  shipping:=case when include_shipping then shipping else 0 end;
  total:=total+shipping;
  select coalesce(sum(r.amount),0)*100 into reserved from merchant_partial_refund r where r.order_id=target;
  if total<=0 or total+reserved>captured or total>9007199254740991 then raise exception 'Refund exceeds remaining captured balance';end if;
  return jsonb_build_object('items',items,'amount_minor',trim_scale(total)::text,'amount',trim_scale(total/100)::text,'shipping_refund_minor',trim_scale(shipping)::text,'remaining_minor',trim_scale(captured-reserved-total)::text,'currency',funding->'payment'->>'currency_code');
 end $$;
 create function merchant_refund_quote_check() returns trigger language plpgsql as $$
 declare b merchant_conventional_shipping%rowtype;
 begin
  perform pg_advisory_xact_lock(76124101);
  for b in select * from merchant_conventional_shipping loop
   perform merchant_assert_shipping_accounting(b.id);
   if (select count(*) from order_item i join order_line_item l on l.id=i.item_id where i.order_id=b.order_id and i.deleted_at is null and l.deleted_at is null and (l.raw_unit_price->>'value')::numeric=l.unit_price and (i.raw_quantity->>'value')::numeric=i.quantity)<>jsonb_array_length(b.funding->'quote'->'items') then raise exception 'Original allocation precision changed';end if;
   if exists(select 1 from order_item i join order_line_item_tax_line t on t.item_id=i.item_id where i.order_id=b.order_id and i.deleted_at is null and t.deleted_at is null and coalesce((to_jsonb(t)->'raw_rate'->>'value')::numeric,t.rate) is distinct from t.rate)
    or exists(select 1 from order_item i join order_line_item_adjustment a on a.item_id=i.item_id where i.order_id=b.order_id and i.deleted_at is null and a.deleted_at is null and coalesce((to_jsonb(a)->'raw_amount'->>'value')::numeric,a.amount) is distinct from a.amount)
    or exists(select 1 from order_shipping i join order_shipping_method l on l.id=i.shipping_method_id where i.order_id=b.order_id and i.deleted_at is null and l.deleted_at is null and coalesce((to_jsonb(l)->'raw_amount'->>'value')::numeric,l.amount) is distinct from l.amount)
    or exists(select 1 from order_shipping i join order_shipping_method_tax_line t on t.shipping_method_id=i.shipping_method_id where i.order_id=b.order_id and i.deleted_at is null and t.deleted_at is null and coalesce((to_jsonb(t)->'raw_rate'->>'value')::numeric,t.rate) is distinct from t.rate)
    or exists(select 1 from order_shipping i join order_shipping_method_adjustment a on a.shipping_method_id=i.shipping_method_id where i.order_id=b.order_id and i.deleted_at is null and a.deleted_at is null and coalesce((to_jsonb(a)->'raw_amount'->>'value')::numeric,a.amount) is distinct from a.amount) then raise exception 'Original tax discount or shipping precision changed';end if;
  end loop;return null;
 end $$;
 create function merchant_refund_quote_truncate() returns trigger language plpgsql as $$begin perform pg_advisory_xact_lock(76124101);if exists(select 1 from merchant_conventional_shipping) then raise exception 'Original refund evidence prevents truncate';end if;return null;end $$;
 do $migration$
 declare definition text;start_at integer;end_at integer;
 begin
  select pg_get_functiondef(to_regprocedure('merchant_partial_refund_begin()')) into definition;
  start_at:=strpos(definition,'  v:=b.funding->''quote'';');
  end_at:=strpos(definition,'  select coalesce(sum(amount),0) into used');
  if start_at=0 or end_at<=start_at or strpos(definition,'Tax/discount allocation unsupported')=0 then raise exception 'Known partial refund allocation guard required';end if;
  definition:=left(definition,start_at-1)||'  v:=merchant_refund_allocation(NEW.order_id,i.items,NEW.refund_shipping);
  NEW.amount:=(v->>''amount'')::numeric;NEW.items:=v->''items'';NEW.shipping_amount:=(v->>''shipping_refund_minor'')::numeric/100;
'||substring(definition from end_at);
  execute definition;
 end $migration$;
 `);
    for (const table of [
      "order_line_item",
      "order_line_item_tax_line",
      "order_line_item_adjustment",
      "order_shipping",
      "order_shipping_method",
      "order_shipping_method_tax_line",
      "order_shipping_method_adjustment",
    ]) {
      this.addSql(
        `create constraint trigger merchant_refund_quote_check after insert or update or delete on ${table} deferrable initially deferred for each row execute function merchant_refund_quote_check();create trigger merchant_refund_quote_no_truncate before truncate on ${table} for each statement execute function merchant_refund_quote_truncate();`,
      );
    }
  }
  override async down(): Promise<void> {
    throw Error(
      "Refund allocations require reviewed manual rollback; preserve financial evidence",
    );
  }
}
