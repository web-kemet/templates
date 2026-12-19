import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261223000100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      'create index if not exists "IDX_merchant_email_limit_expiry" on "merchant_email_limit" ("expires_at");',
    );
  }
  override async down(): Promise<void> {
    this.addSql('drop index if exists "IDX_merchant_email_limit_expiry";');
  }
}
