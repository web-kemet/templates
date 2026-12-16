import { merchantReadOutcomes, probeMerchantRead } from "./merchant-read";
import { randomUUID } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  openCredential,
  sealCredential,
  validateGatewaySecrets,
  vaultConfiguration,
} from "./vault";
import {
  draftDisableAllowed,
  draftProjection,
  draftSaveAllowed,
} from "./policy";
const singleton = "nowpayments";
async function ensure(trx: any) {
  await trx("gateway_connection")
    .insert({ id: singleton })
    .onConflict("id")
    .ignore();
  const row = await trx("gateway_connection")
    .where({ id: singleton })
    .forUpdate()
    .first();
  if (!row || row.deleted_at) throw Error("Connection unavailable");
  return row;
}
export async function readConnectionDraft(scope: MedusaContainer) {
  const row = await scope
    .resolve(ContainerRegistrationKeys.PG_CONNECTION)("gateway_connection")
    .where({ id: singleton })
    .first();
  if (row?.deleted_at) throw Error("Connection unavailable");
  const projection = {
    ...draftProjection(row),
    provider_probe_available:
      process.env.GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED === "true",
  };
  if (!row || row.state !== "configured")
    return { ...projection, api_key_check: "not_checked" };
  const evidence = await scope
    .resolve(ContainerRegistrationKeys.PG_CONNECTION)(
      "gateway_connection_audit",
    )
    .where({
      revision: row.revision,
      credential_version_id: row.credential_version_id,
    })
    .whereIn("operation", [...merchantReadOutcomes])
    .whereNull("deleted_at")
    .first();
  if (!evidence) return { ...projection, api_key_check: "not_checked" };
  const stamp = new Date(evidence.created_at).getTime();
  const fresh =
    Number.isFinite(stamp) &&
    stamp <= Date.now() &&
    Date.now() - stamp < 900000;
  return {
    ...projection,
    api_key_check: fresh ? evidence.operation : "expired",
  };
}
/** Bounded DB throttle before password verification. Attempts persist even if verification fails. */
export async function admitConnectionStepup(scope: MedusaContainer) {
  const db = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  await db.transaction(async (trx) => {
    const row = await ensure(trx);
    const { rows: stamps } = await trx.raw("select now() as stamp");
    const now = new Date(stamps[0].stamp).getTime();
    const same =
      row.stepup_window && now - new Date(row.stepup_window).getTime() < 900000;
    if (
      (same && row.stepup_attempts >= 5) ||
      (row.stepup_last_at &&
        now - new Date(row.stepup_last_at).getTime() < 60000)
    )
      throw Error("Try later");
    await trx("gateway_connection")
      .where({ id: singleton })
      .update({
        stepup_window: same ? row.stepup_window : new Date(now),
        stepup_last_at: new Date(now),
        stepup_attempts: same ? row.stepup_attempts + 1 : 1,
        updated_at: trx.fn.now(),
      });
  });
}
export async function saveConnectionDraft(
  scope: MedusaContainer,
  actor: string,
  expected: number,
  api: string,
  ipn: string,
) {
  if (
    !/^user_[A-Za-z0-9]+$/.test(actor) ||
    !Number.isSafeInteger(expected) ||
    expected < 0
  )
    throw Error("Invalid draft");
  const secrets = validateGatewaySecrets(api, ipn),
    config = vaultConfiguration();
  if (
    [...config.keys.values()].some((key) =>
      [
        key.toString("base64"),
        key.toString("base64url"),
        key.toString("hex"),
      ].some(
        (master) => master === secrets.api_key || master === secrets.ipn_secret,
      ),
    )
  )
    throw Error("Invalid gateway credentials");
  const version = `gcv_${randomUUID().replace(/-/g, "")}`;
  const context = { installation: config.installation, version };
  const sealedApi = sealCredential(secrets.api_key, {
    ...context,
    field: "api_key",
  });
  const sealedIpn = sealCredential(secrets.ipn_secret, {
    ...context,
    field: "ipn_secret",
  });
  const db = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  return db.transaction(async (trx) => {
    const row = await ensure(trx);
    if (!draftSaveAllowed(row.state, row.revision, expected))
      throw Error("Draft changed or connection active");
    await trx("gateway_credential_version").insert({
      id: version,
      installation_id: config.installation,
      gateway: "nowpayments",
      key_id: config.active,
      sealed_api_key: JSON.stringify(sealedApi),
      sealed_ipn_secret: JSON.stringify(sealedIpn),
      actor_id: actor,
    });
    const rows = await trx("gateway_connection")
      .where({ id: singleton, revision: expected, state: row.state })
      .whereNull("deleted_at")
      .update({
        revision: expected + 1,
        state: "configured",
        credential_version_id: version,
        updated_at: trx.fn.now(),
      })
      .returning(["revision", "state", "credential_version_id"]);
    if (rows.length !== 1) throw Error("Draft changed");
    await trx("gateway_connection_audit").insert({
      id: `gca_${randomUUID().replace(/-/g, "")}`,
      actor_id: actor,
      operation: "draft_saved",
      revision: expected + 1,
      credential_version_id: version,
    });
    return draftProjection(rows[0]);
  });
}

/** Retain immutable credentials/audit history; never turn a live connection off without draining. */
export async function disableConnectionDraft(
  scope: MedusaContainer,
  actor: string,
  expected: number,
) {
  if (
    !/^user_[A-Za-z0-9]+$/.test(actor) ||
    !Number.isSafeInteger(expected) ||
    expected < 0
  )
    throw Error("Invalid draft");
  const db = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  return db.transaction(async (trx) => {
    const row = await ensure(trx);
    if (
      !draftDisableAllowed(
        row.state,
        row.revision,
        expected,
        row.credential_version_id,
      )
    )
      throw Error("Draft changed or not configured");
    const rows = await trx("gateway_connection")
      .where({
        id: singleton,
        revision: expected,
        state: "configured",
        credential_version_id: row.credential_version_id,
      })
      .whereNull("deleted_at")
      .update({
        revision: expected + 1,
        state: "disabled",
        updated_at: trx.fn.now(),
      })
      .returning(["revision", "state", "credential_version_id"]);
    if (rows.length !== 1) throw Error("Draft changed");
    await trx("gateway_connection_audit").insert({
      id: `gca_${randomUUID().replace(/-/g, "")}`,
      actor_id: actor,
      operation: "draft_disabled",
      revision: expected + 1,
      credential_version_id: row.credential_version_id,
    });
    return draftProjection(rows[0]);
  });
}

/** Read-only account-access check. Snapshot under lock, network outside lock, commit only if unchanged.
 * Transport injection is for tests only; no URL or transport is accepted by an HTTP route. */
export async function checkConnectionMerchantRead(
  scope: MedusaContainer,
  actor: string,
  expected: number,
  transport: typeof fetch = fetch,
) {
  if (
    process.env.GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED !== "true" ||
    !/^user_[A-Za-z0-9]+$/.test(actor) ||
    !Number.isSafeInteger(expected) ||
    expected < 0
  )
    throw Error("Probe unavailable");
  const config = vaultConfiguration();
  const db = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const snapshot = await db.transaction(async (trx) => {
    const row = await ensure(trx);
    if (
      !draftDisableAllowed(
        row.state,
        row.revision,
        expected,
        row.credential_version_id,
      )
    )
      throw Error("Draft changed");
    const version = await trx("gateway_credential_version")
      .where({
        id: row.credential_version_id,
        installation_id: config.installation,
        gateway: "nowpayments",
      })
      .whereNull("deleted_at")
      .first();
    if (
      !version ||
      !version.sealed_api_key ||
      version.key_id !== version.sealed_api_key.key_id
    )
      throw Error("Vault unavailable");
    return {
      version: version.id,
      apiKey: openCredential(version.sealed_api_key, {
        installation: config.installation,
        version: version.id,
        field: "api_key",
      }),
    };
  });
  const operation = await probeMerchantRead(snapshot.apiKey, transport);
  return db.transaction(async (trx) => {
    const row = await ensure(trx);
    if (
      !draftDisableAllowed(
        row.state,
        row.revision,
        expected,
        row.credential_version_id,
      ) ||
      row.credential_version_id !== snapshot.version
    )
      throw Error("Draft changed during check");
    const rows = await trx("gateway_connection")
      .where({
        id: singleton,
        revision: expected,
        state: "configured",
        credential_version_id: snapshot.version,
      })
      .whereNull("deleted_at")
      .update({ revision: expected + 1, updated_at: trx.fn.now() })
      .returning(["revision", "state", "credential_version_id"]);
    if (rows.length !== 1) throw Error("Draft changed");
    await trx("gateway_connection_audit").insert({
      id: `gca_${randomUUID().replace(/-/g, "")}`,
      actor_id: actor,
      operation,
      revision: expected + 1,
      credential_version_id: snapshot.version,
    });
    return { ...draftProjection(rows[0]), api_key_check: operation };
  });
}
