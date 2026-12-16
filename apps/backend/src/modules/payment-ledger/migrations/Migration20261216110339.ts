import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261216110339 extends Migration {
  override async up(): Promise<void> {
    this.addSql(
      `alter table if exists "gateway_completion" drop constraint if exists "gateway_completion_workflow_id_unique";`,
    );
    this.addSql(
      `alter table if exists "gateway_completion" add column if not exists "workflow_id" text null;`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "IDX_gateway_completion_workflow_id_unique" ON "gateway_completion" ("workflow_id") WHERE deleted_at IS NULL;`,
    );
    this.addSql(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_gateway_completion_workflow_history" ON "gateway_completion" ("workflow_id");`,
    );
    // Legacy null values are not guessed/backfilled. New dispatches require durable identity.
    this
      .addSql(`create function "gateway_completion_identity_guard"() returns trigger language plpgsql as $$
      begin
        if TG_OP in ('DELETE', 'TRUNCATE') then raise exception 'Completion dispatch history cannot be removed'; end if;
        if TG_OP = 'INSERT' then
          if NEW.workflow_id is null or NEW.workflow_id !~ '^np_complete_[a-f0-9]{64}$' then raise exception 'New completion requires native workflow identity'; end if;
        elsif NEW.cart_id is distinct from OLD.cart_id or NEW.session_id is distinct from OLD.session_id or NEW.workflow_id is distinct from OLD.workflow_id then
          raise exception 'Completion identity is immutable';
        end if;
        return NEW;
      end $$;`);
    this.addSql(
      `create trigger "gateway_completion_identity_guard" before insert or update or delete on "gateway_completion" for each row execute function "gateway_completion_identity_guard"();`,
    );
    this.addSql(
      `create trigger "gateway_completion_no_truncate" before truncate on "gateway_completion" for each statement execute function "gateway_completion_identity_guard"();`,
    );
  }

  override async down(): Promise<void> {
    this.addSql(`lock table "gateway_completion" in access exclusive mode;`);
    this.addSql(
      `do $$ begin if exists (select 1 from "gateway_completion" where workflow_id is not null) then raise exception 'Cannot downgrade: native workflow identity evidence exists'; end if; end $$;`,
    );
    this.addSql(
      `drop trigger if exists "gateway_completion_identity_guard" on "gateway_completion";`,
    );
    this.addSql(
      `drop trigger if exists "gateway_completion_no_truncate" on "gateway_completion";`,
    );
    this.addSql(
      `drop function if exists "gateway_completion_identity_guard"();`,
    );
    this.addSql(
      `drop index if exists "UQ_gateway_completion_workflow_history";`,
    );
    this.addSql(
      `drop index if exists "IDX_gateway_completion_workflow_id_unique";`,
    );
    this.addSql(`alter table "gateway_completion" drop column "workflow_id";`);
  }
}
