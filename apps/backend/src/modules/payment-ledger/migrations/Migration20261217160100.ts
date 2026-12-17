import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Hash only: the raw random owner capability belongs in the storefront's HttpOnly cookie. */
export class Migration20261217160100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table gateway_checkout_owner(
      cart_id text primary key check(cart_id ~ '^cart_[A-Za-z0-9]+$'),
      capability_hash text not null check(capability_hash ~ '^[a-f0-9]{64}$'),
      customer_id text,
      created_at timestamptz not null default clock_timestamp()
    );
    create function gateway_checkout_owner_immutable() returns trigger language plpgsql as $$ begin raise exception 'Checkout ownership is immutable'; end $$;
    create trigger gateway_checkout_owner_immutable before update or delete on gateway_checkout_owner for each row execute function gateway_checkout_owner_immutable();
    create trigger gateway_checkout_owner_no_truncate before truncate on gateway_checkout_owner for each statement execute function gateway_checkout_owner_immutable();`);
  }
  override async down(): Promise<void> {
    this.addSql(`lock table gateway_checkout_owner in access exclusive mode;
      do $$ begin if exists(select 1 from gateway_checkout_owner) or exists(select 1 from pg_trigger where tgname='gateway_checkout_owner_cart_guard' and not tgisinternal) then raise exception 'Cannot downgrade: checkout ownership exists or guards installed'; end if;end $$;
      drop table gateway_checkout_owner;drop function gateway_checkout_owner_immutable();`);
  }
}
