import { Migration } from "@medusajs/framework/mikro-orm/migrations";
/** Live account-read evidence is NOT live payment admission. Selection/session guards remain test-only. */
export class Migration20261227000100 extends Migration {
  override async up(): Promise<void> {
    this
      .addSql(`alter table merchant_gateway_verification drop constraint merchant_gateway_verification_environment_check;
      alter table merchant_gateway_verification add constraint merchant_gateway_verification_environment_check check(environment in ('test','live'));`);
  }
  override async down(): Promise<void> {
    this
      .addSql(`lock table merchant_gateway_verification in access exclusive mode;
      do $$ begin if exists(select 1 from merchant_gateway_verification where environment='live') then raise exception 'Live account evidence exists; downgrade refused'; end if; end $$;
      alter table merchant_gateway_verification drop constraint merchant_gateway_verification_environment_check;
      alter table merchant_gateway_verification add constraint merchant_gateway_verification_environment_check check(environment='test');`);
  }
}
