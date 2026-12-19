import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Receipt rows remain per-command; sequential admission is separately installed, never auto-enabled. */
export class Migration20261224010300 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
 create table merchant_moyasar_partial_sequence_install(version integer primary key check(version=1));
 create trigger merchant_moyasar_sequence_install_immutable before update or delete on merchant_moyasar_partial_sequence_install for each row execute function merchant_order_operation_guard();
 create trigger merchant_moyasar_sequence_install_truncate before truncate on merchant_moyasar_partial_sequence_install for each statement execute function merchant_order_operation_guard();
 alter table merchant_regional_partial_refund_receipt drop constraint merchant_regional_partial_refund_receipt_session_id_key;
 alter table merchant_regional_partial_refund_receipt add column prior_amount_minor text not null default '0';
 create index merchant_regional_partial_receipt_session on merchant_regional_partial_refund_receipt(session_id);
 create or replace function merchant_regional_partial_receipt_begin() returns trigger language plpgsql as $$
 declare r merchant_partial_refund%rowtype;prior numeric;expected integer;accounted integer;receipts integer;
 begin
  perform pg_advisory_xact_lock(76124101);
  select * into r from merchant_partial_refund where id=NEW.refund_id;
  if r.id is null or not exists(select 1 from merchant_partial_refund_dispatch where id=r.id) or NEW.provider_id is distinct from r.baseline->'funding'->'payment'->>'provider_id' or NEW.session_id is distinct from r.baseline->'funding'->'payment'->>'payment_session_id' or NEW.payment_id is distinct from r.baseline->'funding'->'payment'->'data'->>'payment_id' or NEW.currency is distinct from r.baseline->'funding'->'payment'->>'currency_code' or NEW.amount_minor is distinct from trim_scale(r.amount*100)::text then raise exception 'Exact dispatched Moyasar response receipt required';end if;
  select count(*),coalesce(sum(p.amount),0)*100 into expected,prior from merchant_partial_refund p where p.order_id=r.order_id and p.id<>r.id;
  select count(*) into accounted from merchant_partial_refund_effect e where e.order_id=r.order_id and e.id<>r.id;
  select count(*) into receipts from merchant_regional_partial_refund_receipt x join merchant_partial_refund p on p.id=x.refund_id where p.order_id=r.order_id and p.id<>r.id;
  if NEW.prior_amount_minor is distinct from trim_scale(prior)::text or expected<>accounted or expected<>receipts or (expected>0 and not exists(select 1 from merchant_moyasar_partial_sequence_install where version=1)) then raise exception 'Accounted original Moyasar receipt chain required';end if;
  return NEW;
 end $$;
 `);
  }
  override async down(): Promise<void> {
    throw Error(
      "Sequential refund receipts require reviewed rollback; never discard evidence",
    );
  }
}
