import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261224000100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table email_delivery_event (id text primary key, email text not null, kind text not null, message_ref text not null, occurred_at timestamptz not null, received_at timestamptz not null default now());`,
    );
    this.addSql(
      `create index email_delivery_event_received on email_delivery_event (received_at desc, id);`,
    );
    this.addSql(
      `create table email_recipient_suppression (email text primary key, kind text not null, occurred_at timestamptz not null);`,
    );
  }
  override async down(): Promise<void> {
    this.addSql(
      `do $$ begin if exists(select 1 from email_recipient_suppression) or exists(select 1 from email_delivery_event) then raise exception 'Email monitoring evidence exists; reviewed offline retention/rollback required'; end if; end $$;`,
    );
    this.addSql(
      `drop table email_delivery_event; drop table email_recipient_suppression;`,
    );
  }
}
