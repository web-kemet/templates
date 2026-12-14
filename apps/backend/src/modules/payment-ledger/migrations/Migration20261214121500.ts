import { Migration } from "@medusajs/framework/mikro-orm/migrations";

/** Upgrade only with writers stopped. Never reinterpret/clear an occupied old slot. */
export class Migration20261214121500 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`do $$ begin
      if exists (select 1 from "gateway_write_barrier" where slot is not null) then
        raise exception 'Cannot scope checkout barriers while any writer slot is occupied; reconcile with writers stopped';
      end if;
    end $$;`);
    this.addSql(
      `alter table "gateway_write_barrier" drop constraint "gateway_write_barrier_state_slot_check";`,
    );
    this.addSql(
      `alter table "gateway_write_barrier" add constraint "gateway_write_barrier_state_slot_check" check ((state = 'finished' and slot is null) or (state in ('active', 'uncertain') and slot is not null and slot ~ '^cart-write-v1:[a-f0-9]{64}$'));`,
    );
  }
  override async down(): Promise<void> {
    this.addSql(`do $$ begin
      if exists (select 1 from "gateway_write_barrier" where slot is not null) then
        raise exception 'Cannot downgrade checkout barriers while any writer slot is occupied; reconcile with writers stopped';
      end if;
    end $$;`);
    this.addSql(
      `alter table "gateway_write_barrier" drop constraint "gateway_write_barrier_state_slot_check";`,
    );
    this.addSql(
      `alter table "gateway_write_barrier" add constraint "gateway_write_barrier_state_slot_check" check ((state = 'finished' and slot is null) or (state in ('active', 'uncertain') and slot = 'store-write-v1'));`,
    );
  }
}
