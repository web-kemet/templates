import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { initialFreezeTables } from "../checkout-persistence/native-freeze";
/** Refuse invoice admission when the explicit native staging guard install is absent/partial. */
export async function assertNowpaymentsStagingGuards(
  db: Knex | Knex.Transaction,
) {
  const { rows } = await db.raw(
    `select t.tgname,count(*)::integer as n from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace ns on ns.oid=c.relnamespace where ns.nspname=current_schema() and not t.tgisinternal and t.tgenabled='O' group by t.tgname`,
  );
  const counts = new Map<string, number>(
    rows.map((r: { tgname: string; n: number }) => [r.tgname, r.n]),
  );
  const required: Record<string, number> = {
    gateway_native_freeze_check: initialFreezeTables.length,
    gateway_native_freeze_no_truncate: initialFreezeTables.length,
    gateway_checkout_owner_capture: 1,
    gateway_checkout_owner_cart_guard: 1,
    gateway_accounting_begin: 1,
    gateway_accounting_deferred_check: 5,
    gateway_accounting_no_truncate: 3,
    gateway_order_quote_check: 12,
    gateway_order_no_truncate: 12,
    gateway_bind_admission_order: 1,
    gateway_create_admission_link: 1,
    gateway_admission_link_guard: 1,
    gateway_inventory_reservation_guard: 1,
    gateway_inventory_level_guard: 1,
    gateway_inventory_reservation_truncate: 1,
    gateway_inventory_level_truncate: 1,
  };
  if (
    Object.entries(required).some(([name, count]) => counts.get(name) !== count)
  )
    throw Error("Native staging checkout guards unavailable");
}
