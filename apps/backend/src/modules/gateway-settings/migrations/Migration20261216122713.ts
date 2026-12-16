import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261216122713 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table if exists "gateway_connection_audit" drop constraint if exists "gateway_connection_audit_operation_check";`,
    );

    this.addSql(
      `alter table if exists "gateway_connection_audit" add constraint "gateway_connection_audit_operation_check" check("operation" in ('draft_saved', 'draft_disabled', 'merchant_read_confirmed', 'merchant_read_rejected', 'merchant_read_unavailable', 'merchant_read_invalid_response'));`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(
      `lock table "gateway_connection_audit" in access exclusive mode;`,
    );
    this.addSql(
      `do $$ begin if exists (select 1 from "gateway_connection_audit" where "operation" like 'merchant_read_%') then raise exception 'Cannot downgrade: merchant read evidence exists'; end if; end $$;`,
    );
    this.addSql(
      `alter table if exists "gateway_connection_audit" drop constraint if exists "gateway_connection_audit_operation_check";`,
    );

    this.addSql(
      `alter table if exists "gateway_connection_audit" add constraint "gateway_connection_audit_operation_check" check("operation" in ('draft_saved', 'draft_disabled'));`,
    );
  }
}
