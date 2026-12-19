import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Attribute fractional native component cents to an EXACT existing capture; never round the capture. */
export class Migration20261224010200 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
 do $migration$
 declare definition text;
 begin
  select pg_get_functiondef(to_regprocedure('merchant_refund_component_minor(jsonb)')) into definition;
  if strpos(definition,'paid*100<>trunc(paid*100)')=0 then raise exception 'Known original component calculation required';end if;
  definition:=replace(definition,'merchant_refund_component_minor','merchant_refund_component_exact_minor');
  definition:=replace(definition,' or paid*100<>trunc(paid*100)','');
  execute definition;
  select pg_get_functiondef(to_regprocedure('merchant_refund_lines(text)')) into definition;
  if strpos(definition,'merchant_refund_component_minor')=0 then raise exception 'Known original native lines required';end if;
  definition:=replace(replace(definition,'merchant_refund_lines','merchant_refund_unrounded_lines'),'merchant_refund_component_minor','merchant_refund_component_exact_minor');
  execute definition;
 end $migration$;
 create function merchant_refund_apportion(components jsonb,captured_minor numeric) returns jsonb language plpgsql immutable as $$
 declare component jsonb;seen text[]:='{}';component_key text;amount numeric;raw_total numeric:=0;floor_total numeric:=0;leftover numeric;result jsonb;
 begin
  if jsonb_typeof(components) is distinct from 'array' or jsonb_array_length(components)<1 or jsonb_array_length(components)>101 or captured_minor is null or captured_minor<=0 or captured_minor>9007199254740991 or captured_minor<>trunc(captured_minor) or captured_minor::text='NaN' then raise exception 'Exact captured minor units and bounded components required';end if;
  for component in select * from jsonb_array_elements(components) loop
   component_key:=component->>'key';amount:=(component->>'raw_minor')::numeric;
   if component_key is null or length(component_key)<1 or length(component_key)>150 or component_key=any(seen) or amount is null or amount<0 or amount>captured_minor or amount::text='NaN' then raise exception 'Invalid original component allocation';end if;
   seen:=array_append(seen,component_key);raw_total:=raw_total+amount;floor_total:=floor_total+floor(amount);
  end loop;
  if raw_total<>captured_minor then raise exception 'Unrounded original components must equal exact capture';end if;
  leftover:=captured_minor-floor_total;
  if leftover<0 or leftover>=jsonb_array_length(components) then raise exception 'Invalid remaining penny allocation';end if;
  with ranked as (
   select x->>'key' component_key,(x->>'raw_minor')::numeric raw_minor,
    row_number() over(order by ((x->>'raw_minor')::numeric-floor((x->>'raw_minor')::numeric)) desc,(x->>'key') collate "C") position
   from jsonb_array_elements(components) x
  ), allocated as (
   select r.component_key,r.raw_minor,floor(r.raw_minor)+case when r.position<=leftover then 1 else 0 end assigned from ranked r
  )
  select jsonb_agg(jsonb_build_object('key',a.component_key,'raw_minor',trim_scale(a.raw_minor)::text,'net_minor',trim_scale(a.assigned)::text,'rounding_delta_minor',trim_scale(a.assigned-a.raw_minor)::text) order by a.component_key collate "C") into result from allocated a;
  return result;
 end $$;
 create function merchant_refund_paid_buckets(target text) returns table(component_key text,raw_minor numeric,net_minor numeric,rounding_delta_minor numeric) language plpgsql stable as $$
 declare funding jsonb;components jsonb;shipping numeric;captured numeric;apportioned jsonb;
 begin
  select b.funding into funding from merchant_conventional_shipping b where b.order_id=target;
  if funding is null or funding->'payment'->>'currency_code' not in ('usd','eur','sar','try','gbp') or jsonb_array_length(funding->'quote'->'credit_lines')<>0 then raise exception 'Original supported funding required';end if;
  if (select count(*) from merchant_refund_unrounded_lines(target))<>jsonb_array_length(funding->'quote'->'items') then raise exception 'Original native component count changed';end if;
  captured:=(funding->'payment'->>'amount')::numeric*100;
  if (funding->'quote'->'totals'->>'total')::numeric*100<>captured then raise exception 'Original quote and captured payment differ';end if;
  select coalesce(sum(merchant_refund_component_exact_minor(x||jsonb_build_object('unit_price',x->'amount','quantity',1))),0) into shipping from jsonb_array_elements(funding->'quote'->'shipping_methods') x;
  select coalesce(jsonb_agg(jsonb_build_object('key','item:'||l.line_item_id,'raw_minor',l.net_minor::text)),'[]'::jsonb) into components from merchant_refund_unrounded_lines(target) l;
  components:=components||jsonb_build_array(jsonb_build_object('key','shipping','raw_minor',shipping::text));
  apportioned:=merchant_refund_apportion(components,captured);
  return query select x->>'key',(x->>'raw_minor')::numeric,(x->>'net_minor')::numeric,(x->>'rounding_delta_minor')::numeric from jsonb_array_elements(apportioned) x;
 end $$;
 create or replace function merchant_refund_lines(target text) returns table(line_item_id text,quantity numeric,shipped_quantity numeric,net_minor numeric) language sql stable as $$
 select l.line_item_id,l.quantity,l.shipped_quantity,b.net_minor from merchant_refund_unrounded_lines(target) l join merchant_refund_paid_buckets(target) b on b.component_key='item:'||l.line_item_id $$;
 do $migration$
 declare definition text;original text:='shipping:=merchant_refund_shipping_minor(funding->''quote'');';
 begin
  select pg_get_functiondef(to_regprocedure('merchant_refund_allocation(text,jsonb,boolean)')) into definition;
  if strpos(definition,original)=0 then raise exception 'Known original refund allocation required';end if;
  execute replace(definition,original,'select b.net_minor into shipping from merchant_refund_paid_buckets(target) b where b.component_key=''shipping'';');
 end $migration$;
 do $migration$
 declare definition text;original text:='NEW.baseline:=jsonb_build_object(''funding'',b.funding,';
 begin
  select pg_get_functiondef(to_regprocedure('merchant_partial_refund_begin()')) into definition;
  if strpos(definition,original)=0 then raise exception 'Known original refund baseline required';end if;
  execute replace(definition,original,'NEW.baseline:=jsonb_build_object(''allocation_policy'',''largest_remainder_original_capture_v1'',''paid_buckets'',(select jsonb_agg(to_jsonb(a) order by a.component_key collate "C") from merchant_refund_paid_buckets(NEW.order_id) a),''funding'',b.funding,');
 end $migration$;
 `);
  }
  override async down(): Promise<void> {
    throw Error(
      "Paid penny allocation requires reviewed rollback; preserve financial history",
    );
  }
}
