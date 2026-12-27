import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  gatewayDraftIdentity,
  type ConventionalGateway,
  type GatewayEnvironment,
} from "./gateway-drafts";
import { vaultConfiguration } from "./vault";
export function accountCheckCommand(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid account check");
  const b = raw as Record<string, unknown>;
  if (
    Object.keys(b).sort().join() !==
      "confirmation,draft_revision,environment,mfa_code,password" ||
    b.confirmation !== "check_account_read_only" ||
    !Number.isSafeInteger(b.draft_revision) ||
    Number(b.draft_revision) < 1 ||
    Number(b.draft_revision) >= 2147483647 ||
    typeof b.password !== "string" ||
    !b.password ||
    b.password.length > 128 ||
    typeof b.mfa_code !== "string" ||
    (b.mfa_code !== "" && !/^\d{6,8}$/.test(b.mfa_code)) ||
    !["test", "live"].includes(String(b.environment)) ||
    typeof b.environment !== "string"
  )
    throw Error("Invalid account check");
  return {
    environment: b.environment as GatewayEnvironment,
    draft_revision: b.draft_revision as number,
    password: b.password,
    mfa_code: b.mfa_code,
  };
}
export async function readAccountCheck(
  scope: MedusaContainer,
  gateway: ConventionalGateway,
  environment: GatewayEnvironment,
  env: NodeJS.ProcessEnv = process.env,
) {
  gatewayDraftIdentity(gateway, environment);
  const { installation } = vaultConfiguration(env);
  const db = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const draft = await db("merchant_gateway_draft")
    .where({ gateway, environment })
    .first();
  const row =
    draft?.state === "configured" && draft.credential_version_id
      ? await db("merchant_gateway_verification")
          .where({
            installation_id: installation,
            gateway,
            environment,
            credential_version_id: draft.credential_version_id,
          })
          .orderBy("created_at", "desc")
          .orderBy("id", "desc")
          .first()
      : null;
  const stamp = row ? new Date(row.created_at).getTime() : NaN;
  const fresh =
    Number.isFinite(stamp) &&
    stamp <= Date.now() &&
    Date.now() - stamp < 900000;
  return {
    gateway,
    environment,
    draft_revision: draft?.revision ?? 0,
    configured: draft?.state === "configured",
    available: env.GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED === "true",
    result: row ? (fresh ? row.result : "expired") : "not_checked",
    checked_at: row ? new Date(row.created_at).toISOString() : null,
    scope: "account_read_only" as const,
    activation_allowed: false as const,
  };
}
