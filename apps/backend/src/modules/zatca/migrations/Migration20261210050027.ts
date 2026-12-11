import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261210050027 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "zatca_invoice" ("id" text not null, "order_id" text not null, "document_kind" text check ("document_kind" in ('invoice', 'credit_note', 'debit_note')) not null, "status" text check ("status" in ('draft', 'pending', 'accepted', 'rejected')) not null default 'draft', "environment" text check ("environment" in ('sandbox', 'production')) not null default 'sandbox', "snapshot" jsonb not null, "authority_reference" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "zatca_invoice_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_zatca_invoice_order_id" ON "zatca_invoice" ("order_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_zatca_invoice_deleted_at" ON "zatca_invoice" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "zatca_invoice" cascade;`);
  }

}
