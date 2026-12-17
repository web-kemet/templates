import { randomUUID } from "node:crypto";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { openCredential, sealCredential, vaultConfiguration } from "./vault";
export type ConventionalGateway = "stripe" | "iyzico" | "moyasar";
export type GatewayEnvironment = "test" | "live";
export const gatewayCredentialNames = {
  stripe: ["secret_key", "publishable_key", "webhook_secret"],
  iyzico: ["api_key", "secret_key"],
  moyasar: ["secret_key", "publishable_key", "webhook_secret"],
} as const;
export function gatewayDraftIdentity(gateway: unknown, environment: unknown) {
  if (
    typeof gateway !== "string" ||
    !Object.prototype.hasOwnProperty.call(gatewayCredentialNames, gateway) ||
    typeof environment !== "string" ||
    !["test", "live"].includes(environment)
  )
    throw Error("Invalid gateway selection");
  return {
    gateway: gateway as ConventionalGateway,
    environment: environment as GatewayEnvironment,
  };
}
export function validateMerchantCredentials(
  gateway: ConventionalGateway,
  environment: GatewayEnvironment,
  raw: unknown,
) {
  gatewayDraftIdentity(gateway, environment);
  if (
    !raw ||
    typeof raw !== "object" ||
    Array.isArray(raw) ||
    Object.getPrototypeOf(raw) !== Object.prototype
  )
    throw Error("Invalid gateway credentials");
  const fields = gatewayCredentialNames[gateway],
    input = raw as Record<string, unknown>;
  if (Object.keys(input).sort().join() !== [...fields].sort().join())
    throw Error("Invalid gateway credentials");
  const credentials: Record<string, string> = {};
  for (const field of fields) {
    const value = input[field];
    if (
      typeof value !== "string" ||
      value.length < 8 ||
      value.length > 512 ||
      /[\x00-\x20\x7f]/.test(value)
    )
      throw Error("Invalid gateway credentials");
    credentials[field] = value;
  }
  if (new Set(Object.values(credentials)).size !== fields.length)
    throw Error("Independent gateway credentials required");
  if (gateway === "stripe" || gateway === "moyasar") {
    const mode = environment === "test" ? "test" : "live";
    if (
      !new RegExp(`^sk_${mode}_[A-Za-z0-9]+$`).test(credentials.secret_key) ||
      !new RegExp(`^pk_${mode}_[A-Za-z0-9]+$`).test(credentials.publishable_key)
    )
      throw Error("Gateway credential mode mismatch");
    if (
      gateway === "stripe" &&
      !/^whsec_[A-Za-z0-9]+$/.test(credentials.webhook_secret)
    )
      throw Error("Invalid gateway credentials");
  }
  // iyzico mode is an explicit selection, never inferred from arbitrary key prefixes.
  return credentials;
}
export function merchantGatewayCommand(body: unknown) {
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    Object.getPrototypeOf(body) !== Object.prototype
  )
    throw Error("Invalid gateway command");
  const b = body as Record<string, unknown>;
  const allowed =
    b.operation === "save"
      ? [
          "operation",
          "environment",
          "revision",
          "credentials",
          "password",
          "mfa_code",
        ]
      : [
          "operation",
          "environment",
          "revision",
          "confirmation",
          "password",
          "mfa_code",
        ];
  if (
    Object.keys(b).sort().join() !== allowed.sort().join() ||
    typeof b.operation !== "string" ||
    !["save", "disable"].includes(b.operation) ||
    !Number.isSafeInteger(b.revision) ||
    Number(b.revision) < 0 ||
    Number(b.revision) >= 2147483647 ||
    typeof b.environment !== "string" ||
    !["test", "live"].includes(b.environment) ||
    typeof b.password !== "string" ||
    !b.password ||
    b.password.length > 128 ||
    typeof b.mfa_code !== "string" ||
    (b.mfa_code !== "" && !/^[0-9]{6,8}$/.test(b.mfa_code)) ||
    (b.operation === "disable" && b.confirmation !== "disable_draft")
  )
    throw Error("Invalid gateway command");
  return {
    operation: b.operation as "save" | "disable",
    environment: b.environment as GatewayEnvironment,
    revision: b.revision as number,
    password: b.password,
    mfa_code: b.mfa_code,
    credentials: b.credentials,
  };
}
function projection(
  gateway: ConventionalGateway,
  environment: GatewayEnvironment,
  row?: { revision: number; state: string },
) {
  return {
    gateway,
    environment,
    revision: row?.revision ?? 0,
    state: row?.state ?? "disabled",
    credential_present: row?.state === "configured",
    verification: "not_checked",
    draft_only: true as const,
    activation_allowed: false as const,
  };
}
export async function readMerchantGatewayDraft(
  scope: MedusaContainer,
  gateway: ConventionalGateway,
  environment: GatewayEnvironment,
) {
  gatewayDraftIdentity(gateway, environment);
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  const row = await db("merchant_gateway_draft")
    .where({ gateway, environment })
    .first();
  return projection(gateway, environment, row);
}
/** Credential draft only. No provider call, registration, session binding or activation. */
export async function writeMerchantGatewayDraft(
  scope: MedusaContainer,
  gateway: ConventionalGateway,
  actor: string,
  command: ReturnType<typeof merchantGatewayCommand>,
  env: NodeJS.ProcessEnv = process.env,
) {
  const identity = gatewayDraftIdentity(gateway, command.environment);
  if (
    !/^user_[A-Za-z0-9]+$/.test(actor) ||
    !Number.isSafeInteger(command.revision) ||
    command.revision < 0 ||
    command.revision >= 2147483647 ||
    !["save", "disable"].includes(command.operation)
  )
    throw Error("Invalid gateway command");
  const config = vaultConfiguration(env),
    version = `gcv_${randomUUID().replace(/-/g, "")}`;
  const sealed: Record<string, unknown> = {};
  if (command.operation === "save") {
    const credentials = validateMerchantCredentials(
      gateway,
      identity.environment,
      command.credentials,
    );
    for (const [name, value] of Object.entries(credentials)) {
      if (
        [...config.keys.values()].some((key) =>
          [
            key.toString("base64"),
            key.toString("hex"),
            key.toString("base64url"),
          ].includes(value),
        )
      )
        throw Error("Invalid gateway credentials");
      sealed[name] = sealCredential(
        value,
        {
          installation: config.installation,
          version,
          field: "merchant_secret",
          gateway,
          environment: identity.environment,
          credentialName: name,
        },
        env,
      );
    }
  }
  const db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  return db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='15s'",
    );
    await trx("merchant_gateway_draft")
      .insert(identity)
      .onConflict(["gateway", "environment"])
      .ignore();
    const row = await trx("merchant_gateway_draft")
      .where(identity)
      .forUpdate()
      .first();
    if (
      !row ||
      row.revision !== command.revision ||
      !["disabled", "configured"].includes(row.state) ||
      (command.operation === "disable" &&
        (row.state !== "configured" || !row.credential_version_id))
    )
      throw Error("Gateway draft changed");
    if (command.operation === "save")
      await trx("merchant_gateway_version").insert({
        id: version,
        ...identity,
        installation_id: config.installation,
        key_id: config.active,
        sealed_credentials: JSON.stringify(sealed),
        actor_id: actor,
      });
    const credentialVersion =
      command.operation === "save" ? version : row.credential_version_id;
    const state = command.operation === "save" ? "configured" : "disabled",
      revision = row.revision + 1;
    await trx("merchant_gateway_draft")
      .where(identity)
      .update({
        revision,
        state,
        credential_version_id: credentialVersion,
        updated_at: trx.raw("clock_timestamp()"),
      });
    await trx("merchant_gateway_audit").insert({
      ...identity,
      revision,
      actor_id: actor,
      operation:
        command.operation === "save" ? "draft_saved" : "draft_disabled",
      credential_version_id: credentialVersion,
    });
    return projection(gateway, identity.environment, { revision, state });
  });
}

/** Trusted server use only. Version must come from a durable session binding, never a shopper body.
 * Does not authorize creation of a new payment or imply this draft is enabled.
 */
export async function readMerchantGatewayVersion(
  scope: MedusaContainer,
  gateway: ConventionalGateway,
  environment: GatewayEnvironment,
  version: string,
  env: NodeJS.ProcessEnv = process.env,
) {
  gatewayDraftIdentity(gateway, environment);
  if (!/^gcv_[a-f0-9]{32}$/.test(version))
    throw Error("Gateway credential version unavailable");
  const config = vaultConfiguration(env),
    db = scope.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION);
  const row = await db("merchant_gateway_version")
    .where({
      id: version,
      gateway,
      environment,
      installation_id: config.installation,
    })
    .first();
  if (
    !row ||
    !row.sealed_credentials ||
    Object.keys(row.sealed_credentials).sort().join() !==
      [...gatewayCredentialNames[gateway]].sort().join()
  )
    throw Error("Gateway credential version unavailable");
  const credentials: Record<string, string> = {};
  for (const name of gatewayCredentialNames[gateway])
    credentials[name] = openCredential(
      row.sealed_credentials[name],
      {
        installation: config.installation,
        version,
        field: "merchant_secret",
        gateway,
        environment,
        credentialName: name,
      },
      env,
    );
  return validateMerchantCredentials(gateway, environment, credentials);
}
