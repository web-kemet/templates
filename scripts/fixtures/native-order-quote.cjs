// SCRATCH ONLY: deferred relational quote checks for the admission experiment.
module.exports = async function installQuote({ db, referenceOrderId }) {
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
  await db.raw(`
 alter table probe_order_admission add column expected_quote jsonb not null;
 create function probe_quote_projection(target text) returns jsonb language sql as $$
 select jsonb_build_object(
 'header',to_jsonb(o)-array['id','display_id','custom_display_id','created_at','updated_at','deleted_at','metadata','version','status','no_notification','shipping_address_id','billing_address_id'],
 'summary_pricing',coalesce((select jsonb_agg(jsonb_build_object('current',s.totals->'current_order_total','original',s.totals->'original_order_total','raw_current',s.totals->'raw_current_order_total','raw_original',s.totals->'raw_original_order_total') order by s.version) from order_summary s where s.order_id=o.id and s.deleted_at is null),'[]'::jsonb),
 'shipping_address',(select to_jsonb(a)-array['id','created_at','updated_at','deleted_at'] from order_address a where a.id=o.shipping_address_id and a.deleted_at is null),
 'billing_address',(select to_jsonb(a)-array['id','created_at','updated_at','deleted_at'] from order_address a where a.id=o.billing_address_id and a.deleted_at is null),
 'items',coalesce((select jsonb_agg(q.data order by q.data::text) from (
   select (to_jsonb(li)-array['id','created_at','updated_at','deleted_at']) || jsonb_build_object(
    'quantity',oi.quantity,'raw_quantity',oi.raw_quantity,'override_unit_price',oi.unit_price,'raw_override_unit_price',oi.raw_unit_price,'compare_at_override',oi.compare_at_unit_price,'raw_compare_at_override',oi.raw_compare_at_unit_price,
    'taxes',coalesce((select jsonb_agg(to_jsonb(t)-array['id','item_id','created_at','updated_at','deleted_at'] order by (to_jsonb(t)-array['id','item_id','created_at','updated_at','deleted_at'])::text) from order_line_item_tax_line t where t.item_id=li.id and t.deleted_at is null),'[]'::jsonb),
    'adjustments',coalesce((select jsonb_agg(to_jsonb(t)-array['id','item_id','created_at','updated_at','deleted_at'] order by (to_jsonb(t)-array['id','item_id','created_at','updated_at','deleted_at'])::text) from order_line_item_adjustment t where t.item_id=li.id and t.deleted_at is null),'[]'::jsonb)
   ) as data from order_item oi join order_line_item li on li.id=oi.item_id where oi.order_id=o.id and oi.deleted_at is null and li.deleted_at is null
 ) q),'[]'::jsonb),
 'shipping',coalesce((select jsonb_agg(q.data order by q.data::text) from (
   select (to_jsonb(sm)-array['id','created_at','updated_at','deleted_at']) || jsonb_build_object(
    'taxes',coalesce((select jsonb_agg(to_jsonb(t)-array['id','shipping_method_id','created_at','updated_at','deleted_at'] order by (to_jsonb(t)-array['id','shipping_method_id','created_at','updated_at','deleted_at'])::text) from order_shipping_method_tax_line t where t.shipping_method_id=sm.id and t.deleted_at is null),'[]'::jsonb),
    'adjustments',coalesce((select jsonb_agg(to_jsonb(t)-array['id','shipping_method_id','created_at','updated_at','deleted_at'] order by (to_jsonb(t)-array['id','shipping_method_id','created_at','updated_at','deleted_at'])::text) from order_shipping_method_adjustment t where t.shipping_method_id=sm.id and t.deleted_at is null),'[]'::jsonb)
   ) as data from order_shipping os join order_shipping_method sm on sm.id=os.shipping_method_id where os.order_id=o.id and os.deleted_at is null and sm.deleted_at is null
 ) q),'[]'::jsonb),
 'credits',coalesce((select jsonb_agg(to_jsonb(c)-array['id','order_id','created_at','updated_at','deleted_at'] order by (to_jsonb(c)-array['id','order_id','created_at','updated_at','deleted_at'])::text) from order_credit_line c where c.order_id=o.id and c.deleted_at is null),'[]'::jsonb)
 ) from "order" o where o.id=target and o.deleted_at is null $$;
 create function probe_assert_quote(target text) returns void language plpgsql as $$
 declare admission probe_order_admission%rowtype;
 begin
   select * into admission from probe_order_admission where order_id=target for update;
   if FOUND and admission.expected_quote is distinct from probe_quote_projection(target) then raise exception 'Admitted quote mismatch'; end if;
 end $$;
 create function probe_quote_change() returns trigger language plpgsql as $$
 declare oldj jsonb; newj jsonb; targets text[]; target text;
 begin
   if TG_OP<>'INSERT' then oldj:=to_jsonb(OLD); end if;
   if TG_OP<>'DELETE' then newj:=to_jsonb(NEW); end if;
   if TG_TABLE_NAME='order' then targets:=array[oldj->>'id',newj->>'id'];
   elsif TG_TABLE_NAME in ('order_item','order_shipping','order_credit_line','order_summary') then targets:=array[oldj->>'order_id',newj->>'order_id'];
   elsif TG_TABLE_NAME='order_address' then select array_agg(id) into targets from "order" where shipping_address_id=any(array[oldj->>'id',newj->>'id']) or billing_address_id=any(array[oldj->>'id',newj->>'id']);
   elsif TG_TABLE_NAME in ('order_line_item','order_line_item_tax_line','order_line_item_adjustment') then
     select array_agg(order_id) into targets from order_item where item_id=any(case when TG_TABLE_NAME='order_line_item' then array[oldj->>'id',newj->>'id'] else array[oldj->>'item_id',newj->>'item_id'] end);
   else
     select array_agg(order_id) into targets from order_shipping where shipping_method_id=any(case when TG_TABLE_NAME='order_shipping_method' then array[oldj->>'id',newj->>'id'] else array[oldj->>'shipping_method_id',newj->>'shipping_method_id'] end);
   end if;
   foreach target in array coalesce(targets,array[]::text[]) loop perform probe_assert_quote(target); end loop;
   return null;
 end $$;
 create function probe_no_financial_truncate() returns trigger language plpgsql as $$ begin if exists(select 1 from probe_order_admission where state='bound') then raise exception 'Admitted history prevents truncate'; end if; return null; end $$;
 create function probe_admission_immutable() returns trigger language plpgsql as $$ begin
   if TG_OP in ('DELETE','TRUNCATE') then raise exception 'Admission evidence is immutable'; end if;
   if NEW.id is distinct from OLD.id or NEW.cart_id is distinct from OLD.cart_id or NEW.currency_code is distinct from OLD.currency_code or NEW.expected_quote is distinct from OLD.expected_quote or OLD.state<>'authorized' or NEW.state<>'bound' or NEW.order_id is null then raise exception 'Admission evidence is immutable'; end if;
   return NEW;
 end $$;
 create trigger probe_admission_immutable before update or delete on probe_order_admission for each row execute function probe_admission_immutable();
 create trigger probe_admission_no_truncate before truncate on probe_order_admission for each statement execute function probe_admission_immutable();
 `);
  for (const table of tables) {
    await db.raw(
      `create constraint trigger probe_quote_change after insert or update or delete on "${table}" deferrable initially deferred for each row execute function probe_quote_change(); create trigger probe_no_truncate before truncate on "${table}" for each statement execute function probe_no_financial_truncate();`,
    );
  }
  const expected = (
    await db.raw("select probe_quote_projection(?) as quote", [
      referenceOrderId,
    ])
  ).rows[0].quote;
  return {
    expected,
    async cleanup() {
      for (const table of tables)
        await db.raw(
          `drop trigger probe_quote_change on "${table}"; drop trigger probe_no_truncate on "${table}";`,
        );
      await db.raw(
        `drop trigger probe_admission_immutable on probe_order_admission; drop trigger probe_admission_no_truncate on probe_order_admission; drop function probe_admission_immutable(); drop function probe_no_financial_truncate(); drop function probe_quote_change(); drop function probe_assert_quote(text); drop function probe_quote_projection(text);`,
      );
    },
  };
};
