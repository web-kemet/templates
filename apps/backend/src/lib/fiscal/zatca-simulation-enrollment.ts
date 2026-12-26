/** Internal simulation enrollment only. Issued credentials are NOT production-ready/trusted. */
import { createHash } from "node:crypto";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { vaultConfiguration } from "../payment-connection/vault";
import { readZatcaSimulationIdentity } from "./zatca-identity-repository";
import {
  openZatcaSimulationPrivateKey,
  sealZatcaIdentityField,
} from "./zatca-identity-vault";
import { checkZatcaSimulationCertificate } from "./zatca-simulation-identity";

type Keyring = ReturnType<typeof vaultConfiguration>;
function reference(installation: unknown, version: unknown, keyring: Keyring) {
  if (
    typeof installation !== "string" ||
    !/^[A-Za-z0-9_-]{1,100}$/.test(installation) ||
    installation !== keyring.installation ||
    typeof version !== "string" ||
    !/^zic_[a-f0-9]{32}$/.test(version)
  )
    throw Error("Invalid ZATCA simulation enrollment reference");
}
function summary(row?: Record<string, any>, retired = false) {
  const state = row?.state ?? "not_started";
  return {
    environment: "simulation" as const,
    state: state as string,
    identity_retired: retired || !!row?.credentials_retired_at,
    dispatch_started: !!row,
    reconciliation_required: [
      "dispatching",
      "unconfirmed",
      "authentication_failed",
    ].includes(state),
    automatic_retry_allowed: false as const,
    submission_ready: false as const,
    issuer_trust_verified: false as const,
    merchant_identity_verified: false as const,
  };
}
async function boundedJson(response: Response): Promise<unknown> {
  if (
    !/^application\/json(?:\s*;|$)/i.test(
      response.headers.get("content-type") || "",
    ) ||
    !response.body
  ) {
    await response.body?.cancel();
    return null;
  }
  const reader = response.body.getReader();
  const parts: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      length += part.value.byteLength;
      if (length > 65536) {
        await reader.cancel();
        return null;
      }
      parts.push(part.value);
    }
    return JSON.parse(Buffer.concat(parts).toString("utf8"));
  } finally {
    reader.releaseLock();
  }
}
function issued(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const d = raw as Record<string, unknown>;
  const id =
    typeof d.requestID === "number" &&
    Number.isSafeInteger(d.requestID) &&
    d.requestID >= 0
      ? String(d.requestID)
      : d.requestID;
  if (
    d.dispositionMessage !== "ISSUED" ||
    (Array.isArray(d.errors)
      ? d.errors.length !== 0
      : d.errors !== undefined && d.errors !== null) ||
    typeof id !== "string" ||
    !/^[0-9]{1,100}$/.test(id) ||
    typeof d.binarySecurityToken !== "string" ||
    d.binarySecurityToken.length > 16384 ||
    typeof d.secret !== "string" ||
    !/^[A-Za-z0-9+/=_-]{8,512}$/.test(d.secret) ||
    d.secret === d.binarySecurityToken
  )
    return null;
  return { request_id: id, token: d.binarySecurityToken, secret: d.secret };
}
export async function readZatcaSimulationEnrollment(
  db: Knex,
  installation: string,
  version: string,
  keyring: Keyring = vaultConfiguration(),
) {
  reference(installation, version, keyring);
  const identity = await db("zatca_simulation_identity")
    .where({ installation, version })
    .first("retired_at");
  if (!identity) throw Error("ZATCA simulation identity unavailable");
  return summary(
    await db("zatca_simulation_enrollment")
      .where({ installation, version })
      .first(),
    !!identity.retired_at,
  );
}
/** OTP is used once in memory only. A committed intent blocks ALL automatic redispatch.
 * Lost process/result persistence => reconciliation, not another enrollment request.
 */
export async function enrollZatcaSimulationIdentity(
  db: Knex,
  command: { installation: string; version: string; otp: string },
  keyring: Keyring = vaultConfiguration(),
  fetcher: typeof fetch = fetch,
) {
  if (
    !command ||
    Object.getPrototypeOf(command) !== Object.prototype ||
    Object.keys(command).sort().join() !== "installation,otp,version" ||
    typeof command.otp !== "string" ||
    !/^[0-9]{6}$/.test(command.otp)
  )
    throw Error("Invalid ZATCA simulation enrollment command");
  const { installation, version, otp } = command;
  reference(installation, version, keyring);
  const context = { installation, version };
  const prepared = await db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='15s'",
    );
    const row = await trx("zatca_simulation_identity")
      .where(context)
      .forUpdate()
      .first();
    if (!row) throw Error("ZATCA simulation identity unavailable");
    const previous = await trx("zatca_simulation_enrollment")
      .where(context)
      .first();
    if (previous) return { existing: summary(previous, !!row.retired_at) };
    const identity = await readZatcaSimulationIdentity(
      trx,
      installation,
      version,
      keyring,
    );
    const privateKey = openZatcaSimulationPrivateKey(
      row.sealed_private_key,
      context,
      keyring,
    );
    const digest = createHash("sha256").update(identity.csr_pem).digest("hex");
    await trx("zatca_simulation_enrollment").insert({
      ...context,
      csr_digest: digest,
      state: "dispatching",
    });
    return { csr: identity.csr_base64, privateKey };
  });
  if (prepared.existing) return prepared.existing;
  let state = "unconfirmed";
  let evidence: Record<string, unknown> = {};
  try {
    const response = await fetcher(
      "https://gw-fatoora.zatca.gov.sa/e-invoicing/simulation/compliance",
      {
        method: "POST",
        redirect: "error",
        cache: "no-store",
        credentials: "omit",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "Accept-Version": "V2",
          "Accept-Language": "en",
          OTP: otp,
        },
        body: JSON.stringify({ csr: prepared.csr }),
        signal: AbortSignal.timeout(10000),
      },
    );
    if ([401, 403].includes(response.status)) {
      state = "authentication_failed";
      await response.body?.cancel();
    } else if ([400, 422].includes(response.status)) {
      state = "rejected";
      await response.body?.cancel();
    } else if ([200, 201].includes(response.status)) {
      const data = issued(await boundedJson(response));
      if (data) {
        const binding = checkZatcaSimulationCertificate(
          data.token,
          prepared.privateKey!,
        );
        evidence = {
          request_id: data.request_id,
          sealed_token: JSON.stringify(
            sealZatcaIdentityField(
              data.token,
              { ...context, field: "binary_security_token" },
              keyring,
            ),
          ),
          sealed_secret: JSON.stringify(
            sealZatcaIdentityField(
              data.secret,
              { ...context, field: "secret" },
              keyring,
            ),
          ),
          certificate_binding: JSON.stringify(binding),
        };
        state = "issued_pending_validation";
      }
    } else {
      await response.body?.cancel();
    }
  } catch {
    state = "unconfirmed";
    evidence = {};
  }
  try {
    await db.transaction(async (trx) => {
      await trx.raw(
        "set local lock_timeout='5s';set local statement_timeout='15s'",
      );
      // Same identity -> enrollment lock ordering as reservation/retirement.
      const identity = await trx("zatca_simulation_identity")
        .where(context)
        .forUpdate()
        .first("retired_at");
      if (!identity || identity.retired_at) {
        state = "unconfirmed";
        evidence = {};
      }
      const changed = await trx("zatca_simulation_enrollment")
        .where({ ...context, state: "dispatching" })
        .update({ state, ...evidence, completed_at: trx.fn.now() });
      if (changed !== 1) throw Error();
    });
  } catch {
    throw Error(
      "ZATCA simulation enrollment requires reconciliation; do not resend",
    );
  }
  return readZatcaSimulationEnrollment(db, installation, version, keyring);
}
