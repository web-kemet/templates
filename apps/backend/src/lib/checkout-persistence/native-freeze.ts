import type { Knex } from "@medusajs/framework/mikro-orm/knex";
/** Initial admission freeze only: no native completion/payment transition exemptions. */
export const initialFreezeTables = [
  "cart",
  "cart_address",
  "cart_line_item",
  "cart_line_item_tax_line",
  "cart_line_item_adjustment",
  "cart_shipping_method",
  "cart_shipping_method_tax_line",
  "cart_shipping_method_adjustment",
  "credit_line",
  "cart_payment_collection",
  "payment_collection",
  "payment_session",
  "payment",
  "capture",
  "refund",
] as const;
/**
 * Explicit post-native-schema installation primitive. No automatic startup install or
 * activation; existing writers must be stopped for an accepted production deployment.
 * It takes exclusive native table locks and refuses if admission rows already exist.
 * Current full-scan/global serialization is NOT production throughput acceptance.
 * There is deliberately no uninstall/release/unfreeze or financial transition API.
 */
export async function installInitialAdmissionFreezeGuards(
  trx: Knex.Transaction,
): Promise<void> {
  if (trx?.isTransaction !== true)
    throw Error("Freeze installation requires transaction");
  await trx.raw(
    `lock table gateway_order_admission,gateway_admission_freeze,${initialFreezeTables.map((t) => `"${t}"`).join(",")} in access exclusive mode`,
  );
  if (await trx("gateway_order_admission").first())
    throw Error("Cannot install freeze after admission history exists");
  await trx.raw(`
 create function gateway_native_freeze_graph(target text) returns jsonb language sql as $$
 select jsonb_build_object('header',to_jsonb(c)-array['updated_at'],
 'addresses',coalesce((select jsonb_agg(to_jsonb(a) order by a.id) from cart_address a where a.id in(c.shipping_address_id,c.billing_address_id)),'[]'::jsonb),
 'items',coalesce((select jsonb_agg(to_jsonb(i) order by i.id) from cart_line_item i where i.cart_id=c.id),'[]'::jsonb),
 'taxes',coalesce((select jsonb_agg(to_jsonb(t) order by t.id) from cart_line_item_tax_line t join cart_line_item i on i.id=t.item_id where i.cart_id=c.id),'[]'::jsonb),
 'adjustments',coalesce((select jsonb_agg(to_jsonb(t) order by t.id) from cart_line_item_adjustment t join cart_line_item i on i.id=t.item_id where i.cart_id=c.id),'[]'::jsonb),
 'shipping',coalesce((select jsonb_agg(to_jsonb(s) order by s.id) from cart_shipping_method s where s.cart_id=c.id),'[]'::jsonb),
 'shipping_taxes',coalesce((select jsonb_agg(to_jsonb(t) order by t.id) from cart_shipping_method_tax_line t join cart_shipping_method s on s.id=t.shipping_method_id where s.cart_id=c.id),'[]'::jsonb),
 'shipping_adjustments',coalesce((select jsonb_agg(to_jsonb(t) order by t.id) from cart_shipping_method_adjustment t join cart_shipping_method s on s.id=t.shipping_method_id where s.cart_id=c.id),'[]'::jsonb),
 'payment_links',coalesce((select jsonb_agg(to_jsonb(l) order by l.id) from cart_payment_collection l where l.cart_id=c.id),'[]'::jsonb),
 'payment_collections',coalesce((select jsonb_agg(to_jsonb(p) order by p.id) from payment_collection p where p.id in(select l.payment_collection_id from cart_payment_collection l where l.cart_id=c.id)),'[]'::jsonb),
 'payment_sessions',coalesce((select jsonb_agg(to_jsonb(p) order by p.id) from payment_session p where p.payment_collection_id in(select l.payment_collection_id from cart_payment_collection l where l.cart_id=c.id)),'[]'::jsonb),
 'payments',coalesce((select jsonb_agg(to_jsonb(p) order by p.id) from payment p where p.payment_collection_id in(select l.payment_collection_id from cart_payment_collection l where l.cart_id=c.id)),'[]'::jsonb),
 'captures',coalesce((select jsonb_agg(to_jsonb(p) order by p.id) from capture p where p.payment_id in(select p.id from payment p join cart_payment_collection l on l.payment_collection_id=p.payment_collection_id where l.cart_id=c.id)),'[]'::jsonb),
 'refunds',coalesce((select jsonb_agg(to_jsonb(p) order by p.id) from refund p where p.payment_id in(select p.id from payment p join cart_payment_collection l on l.payment_collection_id=p.payment_collection_id where l.cart_id=c.id)),'[]'::jsonb),
 'credits',coalesce((select jsonb_agg(to_jsonb(t) order by t.id) from credit_line t where t.cart_id=c.id),'[]'::jsonb)) from cart c where c.id=target $$;

 create function gateway_native_freeze_projection(target text) returns jsonb language sql as $$
 select case when graph is null then null else jsonb_build_object('schema','native-freeze-sha256-v1','sha256',encode(sha256(convert_to(graph::text,'UTF8')),'hex')) end from (select gateway_native_freeze_graph(target) as graph) q $$;
 create function gateway_native_freeze_check() returns trigger language plpgsql as $$
 declare frozen gateway_admission_freeze%rowtype;
 begin
  if current_setting('transaction_isolation')<>'read committed' then raise exception 'Native freeze isolation unsupported'; end if;
  perform pg_advisory_xact_lock(76124101);
  for frozen in select * from gateway_admission_freeze order by cart_id for update loop
   if frozen.native_evidence is distinct from gateway_native_freeze_projection(frozen.cart_id) then raise exception 'Durable native admission freeze changed'; end if;
   if exists(select 1 from cart_payment_collection own_link join cart_payment_collection other_link on other_link.payment_collection_id=own_link.payment_collection_id where own_link.cart_id=frozen.cart_id and other_link.cart_id<>frozen.cart_id) then raise exception 'Durable native admission collection shared'; end if;
  end loop;
  return null;
 end $$;
 create function gateway_native_freeze_capture() returns trigger language plpgsql as $$
 declare admission gateway_order_admission%rowtype;
 begin
  if current_setting('transaction_isolation')<>'read committed' then raise exception 'Native freeze isolation unsupported'; end if;
  perform pg_advisory_xact_lock(76124101);
  select * into admission from gateway_order_admission where id=NEW.admission_id;
  if not FOUND or admission.cart_id<>NEW.cart_id or NEW.native_evidence is distinct from gateway_native_freeze_projection(NEW.cart_id) then raise exception 'Invalid durable freeze capture'; end if;
  return NEW;
 end $$;
 create trigger gateway_native_freeze_capture before insert on gateway_admission_freeze for each row execute function gateway_native_freeze_capture();
 create function gateway_native_freeze_no_truncate() returns trigger language plpgsql as $$ begin if exists(select 1 from gateway_admission_freeze) then raise exception 'Durable native freeze prevents truncate'; end if; return null; end $$;
 `);
  for (const table of initialFreezeTables)
    await trx.raw(
      `create constraint trigger gateway_native_freeze_check after insert or update or delete on "${table}" deferrable initially deferred for each row execute function gateway_native_freeze_check();create trigger gateway_native_freeze_no_truncate before truncate on "${table}" for each statement execute function gateway_native_freeze_no_truncate();`,
    );
}

/** Caller already retains financial/payment table SHARE locks and inserted the journal. */
export async function persistInitialAdmissionFreeze(
  trx: Knex.Transaction,
  admissionId: string,
  cartId: string,
): Promise<void> {
  if (
    trx?.isTransaction !== true ||
    !/^goa_[a-f0-9]{64}$/.test(admissionId) ||
    !/^cart_[A-Za-z0-9]+$/.test(cartId)
  )
    throw Error("Invalid freeze identity");
  // Function/trigger presence is a hard prerequisite, not a schema-missing fallback.
  const { rows } = await trx.raw(
    `select count(*)::integer as n from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname=current_schema() and not t.tgisinternal and t.tgname in ('gateway_native_freeze_check','gateway_native_freeze_no_truncate') and t.tgenabled='O' and c.relname=any(?::text[])`,
    [[...initialFreezeTables]],
  );
  if (rows[0]?.n !== initialFreezeTables.length * 2)
    throw Error("Native freeze guards unavailable");
  await trx.raw(
    `insert into gateway_admission_freeze(admission_id,cart_id,native_evidence) values(?,?,gateway_native_freeze_projection(?))`,
    [admissionId, cartId, cartId],
  );
}
