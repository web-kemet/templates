import { Migration } from "@medusajs/framework/mikro-orm/migrations";
export class Migration20261218130100 extends Migration {
  override async up(): Promise<void> {
    this
      .addSql(`create table gateway_nowpayments_activation(id text primary key,installation_id text not null,actor_id text not null,revision integer not null unique,credential_version_id text not null references gateway_credential_version(id),created_at timestamptz not null default clock_timestamp());
 create table gateway_nowpayments_recovery(id bigint generated always as identity primary key,actor_id text not null,attempt_id text not null,payment_id text not null,revision text not null,created_at timestamptz not null default clock_timestamp());
 create trigger gateway_nowpayments_recovery_immutable before update or delete on gateway_nowpayments_recovery for each row execute function gateway_settings_evidence_immutable();
 create trigger gateway_nowpayments_recovery_truncate before truncate on gateway_nowpayments_recovery for each statement execute function gateway_settings_evidence_immutable();
 create trigger gateway_nowpayments_activation_immutable before update or delete on gateway_nowpayments_activation for each row execute function gateway_settings_evidence_immutable();
 create trigger gateway_nowpayments_activation_truncate before truncate on gateway_nowpayments_activation for each statement execute function gateway_settings_evidence_immutable();`);
  }
  override async down(): Promise<void> {
    this.addSql(
      `lock table gateway_nowpayments_activation,gateway_nowpayments_recovery in access exclusive mode;do $$ begin if exists(select 1 from gateway_nowpayments_activation) or exists(select 1 from gateway_nowpayments_recovery) then raise exception 'Cannot downgrade: activation history exists';end if;end $$;drop table gateway_nowpayments_recovery;drop table gateway_nowpayments_activation;`,
    );
  }
}
