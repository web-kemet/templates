import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261214113057 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table if exists "gateway_observation" add column if not exists "settlement_policy" text null, add column if not exists "settlement_decision" text null, add column if not exists "settlement_reason" text null, add column if not exists "quoted_amount" text null, add column if not exists "paid_amount" text null;`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(
      `alter table if exists "gateway_observation" drop column if exists "settlement_policy", drop column if exists "settlement_decision", drop column if exists "settlement_reason", drop column if exists "quoted_amount", drop column if exists "paid_amount";`,
    );
  }
}
