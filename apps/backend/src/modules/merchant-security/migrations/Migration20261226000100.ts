import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261226000100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table customer_email_connection (
      id text primary key check(id='singleton'),
      revision integer not null default 0 check(revision>=0),
      installation text not null,
      state text not null check(state in ('configured','checked','active','disabled')),
      provider text not null check(provider in ('brevo','sendgrid')),
      sender text not null,
      version text not null,
      credential jsonb,
      checked_at timestamptz,
      updated_at timestamptz not null default now(),
      check(state='disabled' or credential is not null)
    );`);
    this.addSql(`create table customer_email_connection_event (
      id bigserial primary key, actor_id text not null, revision integer not null,
      operation text not null check(operation in ('save','check','activate','disable')),
      created_at timestamptz not null default now()
    );`);
  }
  override async down(): Promise<void> {
    this.addSql(
      `do $$ begin if exists(select 1 from customer_email_connection) then raise exception 'Email settings exist; review retention before rollback'; end if; end $$;`,
    );
    this.addSql(
      `drop table customer_email_connection_event; drop table customer_email_connection;`,
    );
  }
}
