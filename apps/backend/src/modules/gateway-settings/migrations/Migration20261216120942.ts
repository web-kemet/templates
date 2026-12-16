import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261216120942 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table if exists "gateway_connection_audit" drop constraint if exists "gateway_connection_audit_operation_check";`,
    );

    this.addSql(
      `alter table if exists "gateway_connection_audit" add constraint "gateway_connection_audit_operation_check" check("operation" in ('draft_saved', 'draft_disabled'));`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(
      `lock table "gateway_connection_audit" in access exclusive mode;`,
    );
    this.addSql(
      `do $$ begin if exists (select 1 from "gateway_connection_audit" where "operation" = 'draft_disabled') then raise exception 'Cannot downgrade: draft disable evidence exists'; end if; end $$;`,
    );
    this.addSql(
      `alter table if exists "gateway_connection_audit" drop constraint if exists "gateway_connection_audit_operation_check";`,
    );

    this.addSql(
      `alter table if exists "gateway_connection_audit" add constraint "gateway_connection_audit_operation_check" check("operation" in ('draft_saved'));`,
    );
  }
}
