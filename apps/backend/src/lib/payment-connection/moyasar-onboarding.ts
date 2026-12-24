import { createHash, timingSafeEqual } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { merchantCheckoutInstallation } from "./merchant-checkout";
import { readMerchantGatewayVersion } from "./gateway-drafts";
import { openCredential, sealCredential, vaultConfiguration } from "./vault";
const dbFor = (scope: MedusaContainer) =>
  scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function moyasarOnboardingInstalled(
  env: NodeJS.ProcessEnv = process.env,
) {
  const flag = env.MOYASAR_WEBHOOK_ONBOARDING_ENABLED;
  if (flag && !["true", "false"].includes(flag))
    throw Error("Invalid Moyasar onboarding flag");
  if (flag !== "true") return false;
  if (env.PAYMENT_CHECKOUT_STAGE !== "isolated-staging")
    throw Error("Isolated staging required");
  merchantCheckoutInstallation(env);
  const url = new URL(env.MOYASAR_WEBHOOK_URL || "");
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/integrations/moyasar/webhook"
  )
    throw Error("Fixed HTTPS Moyasar webhook URL required");
  return true;
}
export function parseMoyasarChallenge(raw: unknown, now = Date.now()) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid challenge");
  const b = raw as Record<string, unknown>,
    d = b.data as Record<string, unknown> | undefined;
  const created =
    typeof b.created_at === "string" ? Date.parse(b.created_at) : NaN;
  if (
    b.type !== "webhook_verification" ||
    typeof b.id !== "string" ||
    !uuid.test(b.id) ||
    !d ||
    Array.isArray(d) ||
    typeof d.webhook_id !== "string" ||
    !uuid.test(d.webhook_id) ||
    typeof d.verification_code !== "string" ||
    !/^\d{6}$/.test(d.verification_code) ||
    !Number.isFinite(created) ||
    created > now + 300000 ||
    created <= now - 1800000 ||
    (b.live !== undefined && b.live !== false) ||
    typeof b.secret_token !== "string" ||
    b.secret_token.length > 512
  )
    throw Error("Invalid challenge");
  return {
    event_id: b.id.toLowerCase(),
    webhook_id: d.webhook_id.toLowerCase(),
    code: d.verification_code,
    created_at: new Date(created),
    secret: b.secret_token,
    expires_at: new Date(Math.min(created + 1800000, now + 1800000)),
  };
}
async function current(scope: MedusaContainer, env: NodeJS.ProcessEnv) {
  const { installation } = vaultConfiguration(env);
  const row = await dbFor(scope)("merchant_gateway_draft")
    .where({ gateway: "moyasar", environment: "test", state: "configured" })
    .first();
  if (!row) throw Error("Saved Moyasar test credentials required");
  const credentials = await readMerchantGatewayVersion(
    scope,
    "moyasar",
    "test",
    row.credential_version_id,
    env,
  );
  if (credentials.webhook_secret.length < 32)
    throw Error("Independent webhook secret required");
  return {
    installation,
    version: row.credential_version_id as string,
    credentials,
  };
}
const context = (installation: string, version: string) => ({
  installation,
  version,
  field: "merchant_secret" as const,
  gateway: "moyasar" as const,
  environment: "test" as const,
  credentialName: "webhook_verification_code",
});
export async function receiveMoyasarChallenge(
  scope: MedusaContainer,
  raw: unknown,
  env: NodeJS.ProcessEnv = process.env,
) {
  if (!moyasarOnboardingInstalled(env))
    throw Error("Moyasar onboarding disabled");
  const challenge = parseMoyasarChallenge(raw),
    config = await current(scope, env);
  const digest = (s: string) => createHash("sha256").update(s).digest();
  if (
    !timingSafeEqual(
      digest(challenge.secret),
      digest(config.credentials.webhook_secret),
    )
  )
    throw Error("Challenge authentication failed");
  const identity = {
    event_id: challenge.event_id,
    webhook_id: challenge.webhook_id,
    created_at: challenge.created_at.toISOString(),
    code: challenge.code,
  };
  const payload = JSON.stringify(identity);
  await dbFor(scope).transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='8s';select pg_advisory_xact_lock(76124103)",
    );
    const existing = await trx("moyasar_webhook_challenge")
      .where({
        installation_id: config.installation,
        event_id: challenge.event_id,
      })
      .first();
    if (existing) {
      if (
        existing.credential_version_id !== config.version ||
        openCredential(
          existing.sealed_code,
          context(config.installation, config.version),
          env,
        ) !== payload
      )
        throw Error("Challenge conflict");
      return;
    }
    const count = await trx("moyasar_webhook_challenge")
      .where({ installation_id: config.installation })
      .where("received_at", ">", new Date(Date.now() - 3600000))
      .count("* as total")
      .first();
    if (Number(count?.total) >= 60)
      throw Error("Challenge intake budget reached");
    await trx("moyasar_webhook_challenge").insert({
      installation_id: config.installation,
      event_id: challenge.event_id,
      webhook_id: challenge.webhook_id,
      credential_version_id: config.version,
      created_at: challenge.created_at,
      expires_at: challenge.expires_at,
      sealed_code: sealCredential(
        payload,
        context(config.installation, config.version),
        env,
      ),
    });
  });
}
export async function readMoyasarOnboarding(
  scope: MedusaContainer,
  env: NodeJS.ProcessEnv = process.env,
) {
  if (!moyasarOnboardingInstalled(env))
    return { enabled: false, state: "disabled" };
  const config = await current(scope, env);
  const row = await dbFor(scope)("moyasar_webhook_challenge")
    .where({
      installation_id: config.installation,
      credential_version_id: config.version,
    })
    .orderBy("created_at", "desc")
    .orderBy("event_id")
    .first();
  return {
    enabled: true,
    url: env.MOYASAR_WEBHOOK_URL,
    state: !row
      ? "waiting"
      : new Date(row.expires_at).getTime() <= Date.now()
        ? "expired"
        : "code_received",
    ...(row
      ? {
          event_id: row.event_id,
          webhook_id: row.webhook_id,
          expires_at: row.expires_at,
        }
      : {}),
  };
}
export function revealMoyasarCommand(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid reveal request");
  const b = raw as Record<string, unknown>;
  if (
    Object.keys(b).sort().join() !== "event_id,mfa_code,password" ||
    typeof b.event_id !== "string" ||
    !uuid.test(b.event_id) ||
    typeof b.password !== "string" ||
    !b.password ||
    b.password.length > 128 ||
    typeof b.mfa_code !== "string" ||
    (b.mfa_code !== "" && !/^\d{6,8}$/.test(b.mfa_code))
  )
    throw Error("Explicit authenticated challenge required");
  return {
    event_id: b.event_id.toLowerCase(),
    password: b.password,
    mfa_code: b.mfa_code,
  };
}
export async function revealMoyasarChallenge(
  scope: MedusaContainer,
  eventId: string,
  env: NodeJS.ProcessEnv = process.env,
) {
  if (!moyasarOnboardingInstalled(env))
    throw Error("Moyasar onboarding disabled");
  const config = await current(scope, env),
    status = await readMoyasarOnboarding(scope, env);
  if (
    status.state !== "code_received" ||
    !("event_id" in status) ||
    status.event_id !== eventId
  )
    throw Error("Refresh challenge");
  const row = await dbFor(scope)("moyasar_webhook_challenge")
    .where({
      installation_id: config.installation,
      event_id: eventId,
      credential_version_id: config.version,
    })
    .where("expires_at", ">", new Date())
    .first();
  if (!row) throw Error("Challenge expired");
  const payload = JSON.parse(
    openCredential(
      row.sealed_code,
      context(config.installation, config.version),
      env,
    ),
  );
  if (
    payload.event_id !== row.event_id ||
    payload.webhook_id !== row.webhook_id ||
    payload.created_at !== new Date(row.created_at).toISOString() ||
    !/^\d{6}$/.test(payload.code)
  )
    throw Error("Invalid challenge evidence");
  return {
    code: payload.code as string,
    webhook_id: row.webhook_id as string,
    expires_at: new Date(row.expires_at).toISOString(),
  };
}
