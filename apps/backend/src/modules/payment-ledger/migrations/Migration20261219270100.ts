import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261219270100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
 create table merchant_regional_partial_refund_install(version integer primary key check(version=1));
 create table merchant_regional_partial_refund_receipt(
  refund_id text primary key references merchant_partial_refund(id),session_id text not null unique,provider_id text not null check(provider_id='pp_moyasar_moyasar'),
  payment_id text not null,amount_minor text not null,currency text not null,request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),created_at timestamptz not null default clock_timestamp());
 create function merchant_regional_partial_receipt_begin() returns trigger language plpgsql as $$
 declare r merchant_partial_refund%rowtype;
 begin
  select * into r from merchant_partial_refund where id=NEW.refund_id;
  if r.id is null or not exists(select 1 from merchant_partial_refund_dispatch where id=r.id) or NEW.provider_id is distinct from r.baseline->'funding'->'payment'->>'provider_id' or NEW.session_id is distinct from r.baseline->'funding'->'payment'->>'payment_session_id' or NEW.payment_id is distinct from r.baseline->'funding'->'payment'->'data'->>'payment_id' or NEW.currency is distinct from r.baseline->'funding'->'payment'->>'currency_code' or NEW.amount_minor is distinct from trim_scale(r.amount*100)::text then raise exception 'Exact dispatched Moyasar response receipt required';end if;return NEW;
 end $$;
 create trigger merchant_regional_partial_receipt_begin before insert on merchant_regional_partial_refund_receipt for each row execute function merchant_regional_partial_receipt_begin();
 create trigger merchant_regional_partial_receipt_immutable before update or delete on merchant_regional_partial_refund_receipt for each row execute function merchant_order_operation_guard();
 create trigger merchant_regional_partial_receipt_truncate before truncate on merchant_regional_partial_refund_receipt for each statement execute function merchant_order_operation_guard();
 create trigger merchant_regional_partial_install_immutable before update or delete on merchant_regional_partial_refund_install for each row execute function merchant_order_operation_guard();
 create trigger merchant_regional_partial_install_truncate before truncate on merchant_regional_partial_refund_install for each statement execute function merchant_order_operation_guard();
 `);
  }
  override async down(): Promise<void> {
    this.addSql(
      `lock table merchant_regional_partial_refund_install,merchant_regional_partial_refund_receipt in access exclusive mode;do $$begin if exists(select 1 from merchant_regional_partial_refund_install) or exists(select 1 from merchant_regional_partial_refund_receipt) then raise exception 'Regional refund authority/history prevents downgrade';end if;end $$;drop table merchant_regional_partial_refund_receipt,merchant_regional_partial_refund_install;drop function merchant_regional_partial_receipt_begin();`,
    );
  }
}
