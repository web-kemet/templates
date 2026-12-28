import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Explicit rotation history; does not expand test-only checkout/session admission. */
export class Migration20261229000100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table merchant_payment_selection_audit drop constraint merchant_payment_selection_audit_operation_check;alter table merchant_payment_selection_audit add constraint merchant_payment_selection_audit_operation_check check(operation in ('enabled','disabled','rotated'));`,
    );
  }
  override async down(): Promise<void> {
    this.addSql(
      `lock table merchant_payment_selection_audit in access exclusive mode;do $$begin if exists(select 1 from merchant_payment_selection_audit where operation='rotated') then raise exception 'Credential rotation history prevents downgrade';end if;end$$;alter table merchant_payment_selection_audit drop constraint merchant_payment_selection_audit_operation_check;alter table merchant_payment_selection_audit add constraint merchant_payment_selection_audit_operation_check check(operation in ('enabled','disabled'));`,
    );
  }
}
