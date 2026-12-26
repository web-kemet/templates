import { createPublicKey, randomBytes } from "node:crypto";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { vaultConfiguration } from "../payment-connection/vault";
import {
  createSealedZatcaSimulationIdentity,
  openZatcaSimulationPrivateKey,
} from "./zatca-identity-vault";
import {
  zatcaSimulationIdentity,
  createZatcaSimulationCsr,
} from "./zatca-simulation-identity";

type Keyring = ReturnType<typeof vaultConfiguration>;
function validInstallation(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(value);
}
async function checked(row: Record<string, any>, keyring: Keyring) {
  if (row.retired_at) throw Error("ZATCA simulation identity is retired");
  const identity = zatcaSimulationIdentity(row.identity);
  const privateKey = openZatcaSimulationPrivateKey(
    row.sealed_private_key,
    { installation: row.installation, version: row.version },
    keyring,
  );
  if (
    createPublicKey(privateKey)
      .export({ type: "spki", format: "der" })
      .toString("base64") !== row.public_key_spki
  )
    throw Error("ZATCA simulation identity requires review");
  // Compare the signed request-info, not randomized ECDSA signatures.
  const [{ AsnConvert }, { CertificationRequest }] = await Promise.all([
    import("@peculiar/asn1-schema"),
    import("@peculiar/asn1-csr"),
  ]);
  const parse = (pem: string) => {
    if (
      typeof pem !== "string" ||
      pem.length > 16000 ||
      !/^-----BEGIN CERTIFICATE REQUEST-----\n[A-Za-z0-9+/=\n]+-----END CERTIFICATE REQUEST-----\n$/.test(
        pem,
      )
    )
      throw Error("ZATCA simulation identity requires review");
    return AsnConvert.parse(
      Buffer.from(pem.replace(/-----[^\n]+-----|\s/g, ""), "base64"),
      CertificationRequest,
    );
  };
  const expected = parse(
    (await createZatcaSimulationCsr(identity, privateKey)).csr_pem,
  );
  const actual = parse(row.csr_pem);
  const { verify } = await import("node:crypto");
  const info = Buffer.from(
    AsnConvert.serialize(actual.certificationRequestInfo),
  );
  if (
    !info.equals(
      Buffer.from(AsnConvert.serialize(expected.certificationRequestInfo)),
    ) ||
    actual.signatureAlgorithm.algorithm !== "1.2.840.10045.4.3.2" ||
    actual.signatureAlgorithm.parameters !== undefined ||
    !verify(
      "sha256",
      info,
      createPublicKey(privateKey),
      Buffer.from(actual.signature),
    )
  )
    throw Error("ZATCA simulation identity requires review");
  return {
    environment: "simulation" as const,
    installation: row.installation as string,
    version: row.version as string,
    identity,
    csr_pem: row.csr_pem as string,
    csr_base64: Buffer.from(row.csr_pem).toString("base64"),
    public_key_spki: row.public_key_spki as string,
    identity_state: "prepared" as const,
    submission_ready: false as const,
  };
}
/** Durable idempotent simulation identity preparation. Never enrolls or returns a private key. */
export async function reserveZatcaSimulationIdentity(
  db: Knex,
  command: { installation: string; key: string; identity: unknown },
  keyring: Keyring = vaultConfiguration(),
) {
  if (
    !command ||
    Object.getPrototypeOf(command) !== Object.prototype ||
    Object.keys(command).sort().join() !== "identity,installation,key" ||
    !validInstallation(command.installation) ||
    command.installation !== keyring.installation ||
    typeof command.key !== "string" ||
    !/^[a-f0-9]{32}$/.test(command.key)
  )
    throw Error("Invalid ZATCA simulation identity command");
  const identity = zatcaSimulationIdentity(command.identity);
  return db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='15s'",
    );
    await trx.raw(
      "select pg_advisory_xact_lock(hashtextextended(?, 718490126))",
      ["zatca-identity:" + command.installation],
    );
    const previous = await trx("zatca_simulation_identity")
      .where({ installation: command.installation, command_key: command.key })
      .first();
    if (previous) {
      if (
        JSON.stringify(zatcaSimulationIdentity(previous.identity)) !==
        JSON.stringify(identity)
      )
        throw Error("ZATCA simulation identity command changed; do not replay");
      return { ...(await checked(previous, keyring)), created: false };
    }
    const count = await trx("zatca_simulation_identity")
      .where({ installation: command.installation })
      .count("version as n")
      .first();
    if (Number(count?.n) >= 100)
      throw Error("ZATCA simulation identity history limit reached");
    const version = "zic_" + randomBytes(16).toString("hex");
    const bundle = await createSealedZatcaSimulationIdentity(
      identity,
      { installation: command.installation, version },
      keyring,
    );
    const row = {
      version,
      installation: command.installation,
      command_key: command.key,
      identity: bundle.identity,
      csr_pem: bundle.csr_pem,
      public_key_spki: bundle.public_key_spki,
      sealed_private_key: bundle.sealed_private_key,
    };
    await trx("zatca_simulation_identity").insert({
      ...row,
      identity: JSON.stringify(row.identity),
      sealed_private_key: JSON.stringify(row.sealed_private_key),
    });
    return { ...(await checked(row, keyring)), created: true };
  });
}
export async function readZatcaSimulationIdentity(
  db: Knex,
  installation: string,
  version: string,
  keyring: Keyring = vaultConfiguration(),
) {
  if (
    !validInstallation(installation) ||
    installation !== keyring.installation ||
    typeof version !== "string" ||
    !/^zic_[a-f0-9]{32}$/.test(version)
  )
    throw Error("Invalid ZATCA simulation identity reference");
  const row = await db("zatca_simulation_identity")
    .where({ installation, version })
    .first();
  if (!row) throw Error("ZATCA simulation identity unavailable");
  return checked(row, keyring);
}

/** Explicit key retirement erases the primary-row ciphertext, retaining public audit identity.
 * It cannot erase existing backups or copies and does not revoke an authority certificate.
 */
export async function retireZatcaSimulationIdentity(
  db: Knex,
  installation: string,
  version: string,
  keyring: Keyring = vaultConfiguration(),
) {
  if (
    !validInstallation(installation) ||
    installation !== keyring.installation ||
    typeof version !== "string" ||
    !/^zic_[a-f0-9]{32}$/.test(version)
  )
    throw Error("Invalid ZATCA simulation identity reference");
  const updated = await db("zatca_simulation_identity")
    .where({ installation, version })
    .whereNull("retired_at")
    .update({ sealed_private_key: null, retired_at: db.fn.now() });
  if (
    !updated &&
    !(await db("zatca_simulation_identity")
      .where({ installation, version })
      .first("version"))
  )
    throw Error("ZATCA simulation identity unavailable");
  return {
    installation,
    version,
    environment: "simulation" as const,
    retired: true as const,
    authority_revoked: false as const,
  };
}
