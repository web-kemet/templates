import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261214112521 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table if exists "gateway_attempt" add column if not exists "recovered_by" text null, add column if not exists "recovered_at" timestamptz null;`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(
      `alter table if exists "gateway_attempt" drop column if exists "recovered_by", drop column if exists "recovered_at";`,
    );
  }
}
