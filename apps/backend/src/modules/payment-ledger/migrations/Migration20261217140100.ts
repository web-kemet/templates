import { Migration } from "@medusajs/framework/mikro-orm/migrations";

/** Internal preparation only. Neither a paid-order event nor merchant activation. */
export class Migration20261217140100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table gateway_checkout_preparation(
      admission_id text primary key references gateway_order_admission(id) on delete restrict,
      location_id text not null check(location_id ~ '^sloc_[A-Za-z0-9]+$'),
      state text not null default 'queued' check(state in ('queued','running','retry','prepared','review')),
      attempts integer not null default 0 check(attempts between 0 and 8),
      lease_token uuid, lease_until timestamptz,
      available_at timestamptz not null default clock_timestamp(),
      failure_code text check(failure_code in ('preparation_failed','retry_exhausted')),
      created_at timestamptz not null default clock_timestamp(),
      updated_at timestamptz not null default clock_timestamp(),
      check((state='running')=(lease_token is not null and lease_until is not null)),
      check(state='running' or (lease_token is null and lease_until is null))
    );
    create index gateway_checkout_preparation_due on gateway_checkout_preparation(available_at,created_at) where state in ('queued','retry','running');
    create table gateway_checkout_stage_event(
      admission_id text primary key references gateway_checkout_preparation(admission_id) on delete restrict,
      order_id text not null unique references gateway_admission_order(order_id) on delete restrict,
      type text not null check(type='gateway.order.inventory_reserved.v1'),
      created_at timestamptz not null default clock_timestamp()
    );
    create function gateway_checkout_preparation_guard() returns trigger language plpgsql as $$
    begin
      if TG_OP='TRUNCATE' or TG_OP='DELETE' then raise exception 'Checkout preparation history protected'; end if;
      if TG_TABLE_NAME='gateway_checkout_stage_event' then raise exception 'Checkout stage event is append-only'; end if;
      if NEW.admission_id is distinct from OLD.admission_id or NEW.location_id is distinct from OLD.location_id or NEW.created_at is distinct from OLD.created_at or OLD.state in ('prepared','review') then raise exception 'Checkout preparation identity or terminal state protected'; end if;
      return NEW;
    end $$;
    create function gateway_checkout_prepared_check() returns trigger language plpgsql as $$
    declare job gateway_checkout_preparation%rowtype; event gateway_checkout_stage_event%rowtype;
    begin
      select * into job from gateway_checkout_preparation where admission_id=NEW.admission_id;
      select * into event from gateway_checkout_stage_event where admission_id=NEW.admission_id;
      if (job.state='prepared') is distinct from (event.admission_id is not null) then raise exception 'Checkout prepared stage inconsistent'; end if;
      if job.state='prepared' then
        if not exists(select 1 from gateway_admission_order where admission_id=job.admission_id and order_id=event.order_id)
          or not exists(select 1 from gateway_admission_inventory where admission_id=job.admission_id)
          or exists(select 1 from gateway_admission_inventory i left join reservation_item r on r.id=i.reservation_id where i.admission_id=job.admission_id and (i.location_id<>job.location_id or r.id is null or r.deleted_at is not null or r.line_item_id is distinct from i.line_item_id or r.inventory_item_id is distinct from i.inventory_item_id or r.location_id is distinct from i.location_id or r.quantity is distinct from i.quantity))
        then raise exception 'Checkout prepared inventory unavailable'; end if;
      end if;
      return null;
    end $$;
    create constraint trigger gateway_checkout_prepared_check after insert or update on gateway_checkout_preparation deferrable initially deferred for each row execute function gateway_checkout_prepared_check();
    create constraint trigger gateway_checkout_stage_check after insert on gateway_checkout_stage_event deferrable initially deferred for each row execute function gateway_checkout_prepared_check();
    create trigger gateway_checkout_preparation_guard before update or delete on gateway_checkout_preparation for each row execute function gateway_checkout_preparation_guard();
    create trigger gateway_checkout_preparation_no_truncate before truncate on gateway_checkout_preparation for each statement execute function gateway_checkout_preparation_guard();
    create trigger gateway_checkout_stage_event_guard before update or delete on gateway_checkout_stage_event for each row execute function gateway_checkout_preparation_guard();
    create trigger gateway_checkout_stage_event_no_truncate before truncate on gateway_checkout_stage_event for each statement execute function gateway_checkout_preparation_guard();`);
  }
  override async down(): Promise<void> {
    this
      .addSql(`lock table gateway_checkout_preparation,gateway_checkout_stage_event in access exclusive mode;
      do $$ begin if exists(select 1 from gateway_checkout_preparation) then raise exception 'Cannot downgrade: checkout preparation history exists'; end if; end $$;
      drop table gateway_checkout_stage_event;drop table gateway_checkout_preparation;drop function gateway_checkout_preparation_guard();drop function gateway_checkout_prepared_check();`);
  }
}
