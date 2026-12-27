import { randomBytes } from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { vaultConfiguration } from "../payment-connection/vault";
import { zatcaSimulationIdentity } from "./zatca-simulation-identity";
import {
  reserveZatcaSimulationIdentity,
  retireZatcaSimulationIdentity,
} from "./zatca-identity-repository";
import { enrollZatcaSimulationIdentity } from "./zatca-simulation-enrollment";

const states = [
  "not_started",
  "dispatching",
  "unconfirmed",
  "authentication_failed",
  "rejected",
  "issued_pending_validation",
];
export function fiscalOnboardingCommand(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid fiscal setup command");
  const b = raw as Record<string, unknown>;
  const keys =
    b.operation === "prepare"
      ? ["identity", "key"]
      : b.operation === "enroll"
        ? ["version", "otp"]
        : b.operation === "retire"
          ? ["version"]
          : [];
  if (
    !keys.length ||
    Object.keys(b).sort().join() !==
      [...keys, "operation", "password", "mfa_code", "confirmation"]
        .sort()
        .join() ||
    typeof b.password !== "string" ||
    !b.password ||
    b.password.length > 128 ||
    typeof b.mfa_code !== "string" ||
    (b.mfa_code !== "" && !/^\d{6,8}$/.test(b.mfa_code)) ||
    b.confirmation !==
      (
        {
          prepare: "prepare_simulation_identity",
          enroll: "enroll_simulation_only",
          retire: "retire_simulation_identity",
        } as Record<string, string>
      )[String(b.operation)]
  )
    throw Error("Invalid fiscal setup command");
  if (b.operation === "prepare") {
    if (typeof b.key !== "string" || !/^[a-f0-9]{32}$/.test(b.key))
      throw Error("Invalid fiscal setup key");
    return {
      operation: "prepare" as const,
      key: b.key,
      identity: zatcaSimulationIdentity(b.identity),
      password: b.password,
      mfa_code: b.mfa_code,
    };
  }
  if (typeof b.version !== "string" || !/^zic_[a-f0-9]{32}$/.test(b.version))
    throw Error("Invalid fiscal setup reference");
  if (b.operation === "enroll") {
    if (typeof b.otp !== "string" || !/^\d{6}$/.test(b.otp))
      throw Error("Invalid fiscal setup code");
    return {
      operation: "enroll" as const,
      version: b.version,
      otp: b.otp,
      password: b.password,
      mfa_code: b.mfa_code,
    };
  }
  return {
    operation: "retire" as const,
    version: b.version,
    password: b.password,
    mfa_code: b.mfa_code,
  };
}
export async function readMerchantFiscalOnboarding(
  scope: MedusaContainer,
  env: NodeJS.ProcessEnv = process.env,
) {
  const keyring = vaultConfiguration(env),
    db = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const rows = await db("zatca_simulation_identity as i")
    .leftJoin("zatca_simulation_enrollment as e", function () {
      this.on("i.installation", "=", "e.installation").andOn(
        "i.version",
        "=",
        "e.version",
      );
    })
    .where("i.installation", keyring.installation)
    .select("i.version", "i.identity", "i.retired_at", "e.state")
    .orderBy("i.created_at", "desc")
    .orderBy("i.version", "desc")
    .limit(100);
  return {
    environment: "simulation" as const,
    production_ready: false as const,
    enrollment_enabled:
      env.SAUDI_FISCAL_SIMULATION_ENROLLMENT_ENABLED === "true",
    identities: rows.map((row: Record<string, any>) => {
      const state = row.state ?? "not_started";
      if (!states.includes(state)) throw Error("Fiscal setup requires review");
      return {
        version: row.version,
        identity: zatcaSimulationIdentity(row.identity),
        retired: !!row.retired_at,
        state,
        reconciliation_required: [
          "dispatching",
          "unconfirmed",
          "authentication_failed",
        ].includes(state),
      };
    }),
  };
}
export async function executeMerchantFiscalOnboarding(
  scope: MedusaContainer,
  actor: string,
  command: ReturnType<typeof fiscalOnboardingCommand>,
  env: NodeJS.ProcessEnv = process.env,
  fetcher: typeof fetch = fetch,
) {
  if (
    env.SAUDI_FISCAL_SETTINGS_ENABLED !== "true" ||
    !/^user_[A-Za-z0-9]+$/.test(actor)
  )
    throw Error("Fiscal setup unavailable");
  const keyring = vaultConfiguration(env),
    installation = keyring.installation,
    db = scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  if (command.operation === "prepare") {
    await db.transaction(async (trx: any) => {
      const result = await reserveZatcaSimulationIdentity(
        trx,
        { installation, key: command.key, identity: command.identity },
        keyring,
      );
      if (result.created)
        await trx("zatca_merchant_setup_event").insert({
          id: randomBytes(16).toString("hex"),
          installation,
          version: result.version,
          actor_id: actor,
          operation: "prepare",
        });
    });
  } else if (command.operation === "retire") {
    await db.transaction(async (trx: any) => {
      const row = await trx("zatca_simulation_identity")
        .where({ installation, version: command.version })
        .forUpdate()
        .first("retired_at");
      if (!row) throw Error("Fiscal identity unavailable");
      await retireZatcaSimulationIdentity(
        trx,
        installation,
        command.version,
        keyring,
      );
      if (!row.retired_at)
        await trx("zatca_merchant_setup_event").insert({
          id: randomBytes(16).toString("hex"),
          installation,
          version: command.version,
          actor_id: actor,
          operation: "retire",
        });
    });
  } else {
    if (env.SAUDI_FISCAL_SIMULATION_ENROLLMENT_ENABLED !== "true")
      throw Error("Fiscal enrollment disabled");
    // Record who requested dispatch. The existing durable enrollment intent prevents
    // every automatic resend, including a response lost after a successful request.
    await db.transaction(async (trx: any) => {
      const row = await trx("zatca_simulation_identity")
        .where({ installation, version: command.version })
        .forUpdate()
        .first("retired_at");
      if (!row || row.retired_at) throw Error("Fiscal identity unavailable");
      if (
        await trx("zatca_simulation_enrollment")
          .where({ installation, version: command.version })
          .first("version")
      )
        throw Error("Reload enrollment status; do not resend");
      await trx("zatca_merchant_setup_event").insert({
        id: randomBytes(16).toString("hex"),
        installation,
        version: command.version,
        actor_id: actor,
        operation: "enroll_requested",
      });
    });
    await enrollZatcaSimulationIdentity(
      db,
      { installation, version: command.version, otp: command.otp },
      keyring,
      fetcher,
    );
  }
  return readMerchantFiscalOnboarding(scope, env);
}
