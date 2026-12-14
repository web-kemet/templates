import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261214130207 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table if exists "gateway_checkout" add column if not exists "pricing_snapshot_hash" text null;`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(
      `alter table if exists "gateway_checkout" drop column if exists "pricing_snapshot_hash";`,
    );
  }
}
