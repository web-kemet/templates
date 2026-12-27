import { randomUUID } from "node:crypto";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import type { MedusaContainer } from "@medusajs/framework/types";
import { merchantEmail } from "../email-address";
import {
  emailProviderConfiguration,
  type EmailProvider,
} from "../email-provider-configuration";
import {
  vaultConfiguration,
  openCredential,
  sealCredential,
} from "../payment-connection/vault";
import { probeCustomerEmailSender } from "./provider-probe";
import { customerEmailConfiguration } from "./configuration";
const table = "customer_email_connection";
export type CustomerEmailProjection = {
  revision: number;
  state: "unconfigured" | "configured" | "checked" | "active" | "disabled";
  provider: EmailProvider | null;
  sender: string;
  checked_at: string | null;
};
function projection(row: any): CustomerEmailProjection {
  return {
    revision: row?.revision ?? 0,
    state: row?.state ?? "unconfigured",
    provider: row?.provider ?? null,
    sender: row?.sender ?? "",
    checked_at: row?.checked_at ? new Date(row.checked_at).toISOString() : null,
  };
}
function context(row: any) {
  return {
    installation: row.installation,
    version: row.version,
    field: "email_api_key" as const,
    emailProvider: row.provider as EmailProvider,
    emailFrom: row.sender,
  };
}
function delivery(row: any) {
  if (
    row.installation !== vaultConfiguration().installation ||
    !row.credential ||
    !["brevo", "sendgrid"].includes(row.provider)
  )
    throw Error("Email unavailable");
  return {
    provider: row.provider as EmailProvider,
    from: merchantEmail(row.sender),
    key: openCredential(row.credential, context(row)),
  };
}
export async function readCustomerEmailSettings(scope: MedusaContainer) {
  return projection(
    await scope
      .resolve(ContainerRegistrationKeys.PG_CONNECTION)(table)
      .where({ id: "singleton" })
      .first(),
  );
}
/** Once a merchant config exists, disabled/broken settings NEVER fall back to an installer account. */
export async function customerEmailDelivery(scope: MedusaContainer) {
  if (process.env.EMAIL_PROVIDER_SETTINGS_ENABLED !== "true")
    return emailProviderConfiguration();
  const row = await scope
    .resolve(ContainerRegistrationKeys.PG_CONNECTION)(table)
    .where({ id: "singleton" })
    .first();
  if (!row) return emailProviderConfiguration();
  if (row.state !== "active") throw Error("Customer email unavailable");
  return delivery(row);
}
export function emailSettingsCommand(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw Error("Invalid email settings");
  const b = input as Record<string, unknown>;
  if (
    Object.keys(b).some(
      (k) =>
        ![
          "operation",
          "revision",
          "provider",
          "sender",
          "api_key",
          "password",
          "mfa_code",
          "confirm",
        ].includes(k),
    ) ||
    !["save", "check", "activate", "disable"].includes(String(b.operation)) ||
    !Number.isSafeInteger(b.revision) ||
    Number(b.revision) < 0 ||
    typeof b.password !== "string" ||
    !b.password ||
    b.password.length > 128 ||
    (b.mfa_code !== undefined &&
      (typeof b.mfa_code !== "string" ||
        (b.mfa_code !== "" && !/^\d{6,8}$/.test(b.mfa_code)))) ||
    b.confirm !== true
  )
    throw Error("Invalid email settings");
  if (b.operation === "save") {
    if (
      !["brevo", "sendgrid"].includes(String(b.provider)) ||
      typeof b.api_key !== "string" ||
      b.api_key.length < 16 ||
      b.api_key.length > 512 ||
      /[\x00-\x20\x7f]/.test(b.api_key)
    )
      throw Error("Invalid email settings");
    merchantEmail(b.sender);
  } else if (["provider", "sender", "api_key"].some((k) => k in b))
    throw Error("Invalid email settings");
  return b as {
    operation: "save" | "check" | "activate" | "disable";
    revision: number;
    provider?: EmailProvider;
    sender?: string;
    api_key?: string;
    password: string;
    mfa_code?: string;
    confirm: true;
  };
}
/** Persistent pre-password budget shared across nodes; never roll it back on bad authentication. */
export async function admitEmailSettingsStepup(
  scope: MedusaContainer,
  actor: string,
) {
  const db = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const id = `email-settings:${actor}:${Math.floor(Date.now() / 900000)}`;
  const result = await db.raw(
    `insert into merchant_email_limit(id,count,last_at,expires_at) values(?,1,now(),now()+interval '30 minutes') on conflict(id) do update set count=merchant_email_limit.count+1,last_at=now(),updated_at=now() where merchant_email_limit.count<5 and merchant_email_limit.last_at<=now()-interval '2 seconds' returning id`,
    [id],
  );
  if (result.rows.length !== 1) throw Error("Try later");
}
export async function changeCustomerEmailSettings(
  scope: MedusaContainer,
  actor: string,
  b: ReturnType<typeof emailSettingsCommand>,
  probe = probeCustomerEmailSender,
) {
  b = emailSettingsCommand(b);
  if (!/^user_[A-Za-z0-9]+$/.test(actor)) throw Error("Owner required");
  const db = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  return db.transaction(async (trx) => {
    // Covers first insert too, unlike SELECT FOR UPDATE on a missing singleton.
    await trx.raw(
      "select pg_advisory_xact_lock(hashtext('customer-email-settings-v1'))",
    );
    const row = await trx(table).where({ id: "singleton" }).forUpdate().first();
    if ((row?.revision ?? 0) !== b.revision) throw Error("Reload settings");
    const now = new Date();
    let next: any;
    if (b.operation === "save") {
      next = {
        id: "singleton",
        revision: b.revision + 1,
        installation: vaultConfiguration().installation,
        state: "configured",
        provider: b.provider,
        sender: merchantEmail(b.sender),
        version: "gcv_" + randomUUID().replaceAll("-", ""),
        checked_at: null,
        updated_at: now,
      };
      next.credential = sealCredential(b.api_key!, context(next));
    } else {
      if (!row) throw Error("Configure email first");
      next = { ...row, revision: row.revision + 1, updated_at: now };
      if (b.operation === "check") {
        if (!["configured", "checked"].includes(row.state))
          throw Error("Save before check");
        await probe(delivery(row));
        next.state = "checked";
        next.checked_at = now;
      }
      if (b.operation === "activate") {
        if (
          row.state !== "checked" ||
          !row.checked_at ||
          now.getTime() - new Date(row.checked_at).getTime() > 900000 ||
          new Date(row.checked_at).getTime() > now.getTime()
        )
          throw Error("Check sender again");
        customerEmailConfiguration(process.env, delivery(row));
        next.state = "active";
      }
      if (b.operation === "disable") {
        next.state = "disabled";
        next.credential = null;
        next.checked_at = null;
      }
    }
    await trx(table).insert(next).onConflict("id").merge();
    await trx("customer_email_connection_event").insert({
      actor_id: actor,
      revision: next.revision,
      operation: b.operation,
    });
    return projection(next);
  });
}
