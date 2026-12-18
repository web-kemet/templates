import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261219170100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
 create table merchant_import_job(
 id text primary key, actor_id text not null, state text not null check(state in ('preview','invalid','queued','running','complete','review','canceled','expired')),
 source_hash text not null check(source_hash ~ '^[a-f0-9]{64}$'), preview_hash text not null check(preview_hash ~ '^[a-f0-9]{64}$'),
 payload jsonb not null, setup jsonb not null, created_at timestamptz not null default clock_timestamp(),expires_at timestamptz not null default clock_timestamp()+interval '24 hours',confirmed_at timestamptz,finished_at timestamptz
 );
 create index merchant_import_expiry on merchant_import_job(expires_at) where state in ('preview','invalid');
 create index merchant_import_redaction on merchant_import_job(created_at) where state='expired' and jsonb_array_length(payload->'rows')>0;
 create index merchant_import_actor_created on merchant_import_job(actor_id,created_at desc);
 create unique index merchant_import_one_active on merchant_import_job((1)) where state in ('queued','running');
 create table merchant_import_item(
 job_id text not null references merchant_import_job(id),handle text not null,lines jsonb not null,
 state text not null check(state in ('pending','running','created','rejected','review')),product_id text,code text,started_at timestamptz,finished_at timestamptz,
 primary key(job_id,handle)
 );
 create table merchant_import_audit(
 id bigserial primary key,job_id text not null references merchant_import_job(id),actor_id text not null,event text not null,handle text,created_at timestamptz not null default clock_timestamp()
 );
 create index merchant_import_upload_budget on merchant_import_audit(actor_id,created_at desc) where event='upload';
 create function merchant_import_history_guard() returns trigger language plpgsql as $$ begin raise exception 'Import audit history is append-only';end $$;
 create trigger merchant_import_audit_guard before update or delete on merchant_import_audit for each row execute function merchant_import_history_guard();
 create trigger merchant_import_audit_truncate before truncate on merchant_import_audit for each statement execute function merchant_import_history_guard();
 `);
  }
  override async down(): Promise<void> {
    this.addSql(
      `do $$ begin if exists(select 1 from merchant_import_job) then raise exception 'Import history exists; preserve it';end if;end $$;drop table merchant_import_audit;drop table merchant_import_item;drop table merchant_import_job;drop function merchant_import_history_guard();`,
    );
  }
}
