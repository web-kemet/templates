import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Append-only non-executing review decisions. A withdrawal is NOT a payment outcome. */
export class Migration20261219220100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
      create table merchant_order_review_event (
        sequence bigint generated always as identity unique,id text primary key,
        operation_id text not null references merchant_order_operation(id),actor_id text not null,
        command_id text not null,revision text not null,
        decision text not null check(decision in ('withdraw','escalate')),
        reason text not null check(reason in ('request_withdrawn','duplicate_request','provider_followup','logistics_followup')),
        created_at timestamptz not null,unique(operation_id,command_id));
      create trigger merchant_order_review_event_immutable before update or delete on merchant_order_review_event for each row execute function merchant_order_operation_guard();
      create trigger merchant_order_review_event_truncate before truncate on merchant_order_review_event for each statement execute function merchant_order_operation_guard();
      create table merchant_order_review_install(version integer primary key check(version=1));
      create trigger merchant_order_review_install_immutable before update or delete on merchant_order_review_install for each row execute function merchant_order_operation_guard();
      create trigger merchant_order_review_install_truncate before truncate on merchant_order_review_install for each statement execute function merchant_order_operation_guard();
      create function merchant_order_review_active(target text) returns boolean language sql stable as $$
        select coalesce((select decision<>'withdraw' from merchant_order_review_event where operation_id=target order by sequence desc limit 1),true) $$;
      create function merchant_order_review_revision(target text) returns text language sql stable as $$
        select encode(sha256(convert_to(jsonb_build_object('operation',to_jsonb(o),'events',coalesce((select jsonb_agg(to_jsonb(e) order by sequence) from merchant_order_review_event e where operation_id=o.id),'[]'::jsonb))::text,'UTF8')),'hex') from merchant_order_operation o where id=target $$;
      create function merchant_order_review_begin() returns trigger language plpgsql as $$
      declare op merchant_order_operation%rowtype;previous text;
      begin
        perform pg_advisory_xact_lock(76124101);
        if current_setting('transaction_isolation')<>'read committed' or NEW.actor_id !~ '^user_[A-Za-z0-9]+$' or NEW.command_id !~ '^[a-f0-9]{32}$' or NEW.revision !~ '^[a-f0-9]{64}$' then raise exception 'Review decision identity invalid';end if;
        select * into op from merchant_order_operation where id=NEW.operation_id for update;
        if op.id is null or merchant_order_review_revision(op.id) is distinct from NEW.revision then raise exception 'Reload review before decision';end if;
        perform 1 from gateway_admission_accounting where order_id=op.order_id for update;
        if not exists(select 1 from merchant_order_review_install where version=1) then raise exception 'Review decision guards not installed';end if;
        select decision into previous from merchant_order_review_event where operation_id=op.id order by sequence desc limit 1;
        if previous='withdraw' or previous=NEW.decision or (select count(*) from merchant_order_review_event where operation_id=op.id)>=20 then raise exception 'Review decision requires reload';end if;
        if (NEW.decision='withdraw' and NEW.reason not in ('request_withdrawn','duplicate_request')) or (NEW.decision='escalate' and NEW.reason not in ('provider_followup','logistics_followup')) then raise exception 'Review decision reason invalid';end if;
        if NEW.decision='withdraw' and exists(select 1 from merchant_order_refund where order_id=op.order_id) then raise exception 'Financial command requires reconciliation; withdrawal forbidden';end if;
        NEW.id:='mrev_'||encode(sha256(convert_to(op.id||':'||NEW.command_id,'UTF8')),'hex');NEW.created_at:=clock_timestamp();return NEW;
      end $$;
      create trigger merchant_order_review_event_begin before insert on merchant_order_review_event for each row execute function merchant_order_review_begin();
      alter table merchant_order_operation drop constraint merchant_order_operation_order_id_kind_key;
      create function merchant_order_review_intake_guard() returns trigger language plpgsql as $$
      begin
        perform pg_advisory_xact_lock(76124101);
        perform 1 from gateway_admission_accounting where order_id=NEW.order_id for update;
        if exists(select 1 from merchant_order_operation where order_id=NEW.order_id and kind=NEW.kind and merchant_order_review_active(id)) or (select count(*) from merchant_order_operation where order_id=NEW.order_id)>=100 then raise exception 'Active review or history limit reached';end if;return NEW;
      end $$;
      create trigger merchant_order_review_intake_begin before insert on merchant_order_operation for each row execute function merchant_order_review_intake_guard();
    `);
  }
  override async down(): Promise<void> {
    this
      .addSql(`lock table merchant_order_review_event,merchant_order_operation in access exclusive mode;
      do $$ begin if exists(select 1 from merchant_order_review_event) or exists(select 1 from merchant_order_operation group by order_id,kind having count(*)>1) then raise exception 'Review history prevents downgrade';end if;end $$;
      drop trigger merchant_order_review_intake_begin on merchant_order_operation;drop function merchant_order_review_intake_guard();
      alter table merchant_order_operation add unique(order_id,kind);
      drop table merchant_order_review_event;drop table merchant_order_review_install;drop function merchant_order_review_begin();drop function merchant_order_review_revision(text);drop function merchant_order_review_active(text);`);
  }
}
