import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261209000100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`
 create table merchant_report_job(
 id text primary key, actor_id text not null, state text not null check(state in ('queued','running','complete','failed','canceled','expired')),
 filters jsonb not null, created_at timestamptz not null default clock_timestamp(), expires_at timestamptz not null default clock_timestamp()+interval '24 hours',
 started_at timestamptz, finished_at timestamptz, claim text, snapshot_at timestamptz, row_count integer, content bytea, content_hash text,
 check(row_count is null or row_count between 0 and 20000),check(octet_length(content)<=8388608),
 check(state<>'complete' or (content is not null and content_hash ~ '^[a-f0-9]{64}$' and row_count is not null and snapshot_at is not null))
 );
 create index merchant_report_actor on merchant_report_job(actor_id,created_at desc);
 create index merchant_report_expiry on merchant_report_job(expires_at) where state in ('queued','running','complete');
 create unique index merchant_report_one_active on merchant_report_job((1)) where state in ('queued','running');
 create table merchant_report_audit(id bigserial primary key,job_id text not null references merchant_report_job(id),actor_id text not null,event text not null,created_at timestamptz not null default clock_timestamp());
 create index merchant_report_budget on merchant_report_audit(created_at desc) where event='queued';
 create function merchant_report_audit_guard() returns trigger language plpgsql as $$ begin raise exception 'Report audit is append-only';end $$;
 create trigger merchant_report_audit_update before update or delete on merchant_report_audit for each row execute function merchant_report_audit_guard();
 create trigger merchant_report_audit_truncate before truncate on merchant_report_audit for each statement execute function merchant_report_audit_guard();
 `);
  }
  override async down(): Promise<void> {
    this.addSql(
      `do $$ begin if exists(select 1 from merchant_report_job) then raise exception 'Report history exists; preserve it';end if;end $$;drop table merchant_report_audit;drop table merchant_report_job;drop function merchant_report_audit_guard();`,
    );
  }
}
