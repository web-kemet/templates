import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261225000100 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `create table merchant_agent_connection (id text primary key, owner_id text not null, name text not null, token_hash text not null unique, can_propose boolean not null default false, created_at timestamptz not null default now(), expires_at timestamptz not null, revoked_at timestamptz, last_used_at timestamptz, window_at timestamptz not null default now(), request_count integer not null default 0);`,
    );
    this.addSql(
      `create table merchant_agent_proposal (id text primary key, connection_id text not null references merchant_agent_connection(id), product_id text not null, expected_updated_at text not null, changes jsonb not null, created_at timestamptz not null default now());`,
    );
    this.addSql(
      `create index merchant_agent_proposal_created on merchant_agent_proposal(created_at);`,
    );
    this.addSql(
      `create table merchant_agent_event (id text primary key, connection_id text not null references merchant_agent_connection(id), tool text not null, created_at timestamptz not null default now());`,
    );
    this.addSql(
      `create index merchant_agent_event_connection on merchant_agent_event(connection_id,created_at desc);`,
    );
  }
  override async down(): Promise<void> {
    this.addSql(
      `do $$ begin if exists(select 1 from merchant_agent_connection) then raise exception 'Agent connections exist; revoke and review retention before rollback'; end if; end $$;`,
    );
    this.addSql(
      `drop table merchant_agent_event; drop table merchant_agent_proposal; drop table merchant_agent_connection;`,
    );
  }
}
