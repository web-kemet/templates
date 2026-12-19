import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261220010100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
    create table customer_return_request(
      id text primary key check(id ~ '^[a-f0-9]{32}$'),
      order_id text not null,customer_id text not null,line_item_id text not null,
      quantity integer not null check(quantity>0 and quantity<=1000000),
      created_at timestamptz not null default clock_timestamp(),
      unique(order_id,line_item_id));
    create index customer_return_request_customer on customer_return_request(customer_id,created_at);
    create table customer_lifecycle_notice(
      id text primary key,order_id text not null,kind text not null,
      provider text not null,state text not null check(state in ('unknown','accepted','review')),
      created_at timestamptz not null default clock_timestamp(),accepted_at timestamptz null);
    create index customer_lifecycle_notice_order on customer_lifecycle_notice(order_id,created_at);
    create function customer_lifecycle_notice_guard() returns trigger language plpgsql as $$begin
      if TG_OP='TRUNCATE' then
        if exists(select 1 from customer_lifecycle_notice) then raise exception 'Lifecycle notice history cannot be cleared';end if;return null;
      end if;
      if TG_OP<>'UPDATE' then raise exception 'Lifecycle notice history cannot be deleted';end if;
      if OLD.state<>'unknown' or NEW.state<>'accepted' or NEW.accepted_at is null or
        (to_jsonb(NEW)-'state'-'accepted_at') is distinct from (to_jsonb(OLD)-'state'-'accepted_at') then raise exception 'Invalid lifecycle notice transition';end if;
      return NEW;
    end$$;
    create trigger customer_lifecycle_notice_immutable before update or delete on customer_lifecycle_notice for each row execute function customer_lifecycle_notice_guard();
    create trigger customer_lifecycle_notice_truncate before truncate on customer_lifecycle_notice for each statement execute function customer_lifecycle_notice_guard();
    create function customer_return_request_guard() returns trigger language plpgsql as $$begin
      if TG_OP='TRUNCATE' then
        if exists(select 1 from customer_return_request) then raise exception 'Customer return requests cannot be cleared';end if;return null;
      end if;
      raise exception 'Customer return requests are immutable';
    end$$;
    create trigger customer_return_request_immutable before update or delete on customer_return_request for each row execute function customer_return_request_guard();
    create trigger customer_return_request_truncate before truncate on customer_return_request for each statement execute function customer_return_request_guard();

  `);
  }
  override async down(): Promise<void> {
    this.addSql(`
    lock table customer_return_request,customer_lifecycle_notice in access exclusive mode;
    do $$begin if exists(select 1 from customer_return_request) or exists(select 1 from customer_lifecycle_notice) then raise exception 'Customer lifecycle history prevents downgrade';end if;end$$;
    drop table customer_lifecycle_notice;drop table customer_return_request;drop function customer_lifecycle_notice_guard();drop function customer_return_request_guard();
  `);
  }
}
