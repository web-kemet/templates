import { createHash, randomUUID } from "node:crypto";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { vaultConfiguration } from "../payment-connection/vault";
import { saudiUnsignedDocument } from "./saudi-unsigned-document";
import { prepareSignedSaudiSandboxDocument } from "./saudi-signed-snapshot";
import { prepareSaudiSandboxDocument } from "./saudi-snapshot-preparation";
import { saudiInvoiceHash } from "./saudi-xml-signature";

type Keyring = ReturnType<typeof vaultConfiguration>;
export const simulationArtifactGenesis =
  "XbY4AcS6Y3kG20vUniUxioh1Clu6GoocYoo1AeXqOxY=";
const hex = (s: string) => createHash("sha256").update(s).digest("hex");
function reference(namespace: unknown, id: unknown, keyring: Keyring) {
  if (
    typeof namespace !== "string" ||
    !/^[A-Za-z0-9_-]{1,100}$/.test(namespace) ||
    namespace !== keyring.installation ||
    typeof id !== "string" ||
    !/^zsa_[a-f0-9]{32}$/.test(id)
  )
    throw Error("Invalid signed simulation artifact reference");
}
function content(document: ReturnType<typeof saudiUnsignedDocument>) {
  const { uuid, invoice_counter, previous_invoice_hash, ...value } = document;
  return value;
}
function fingerprint(
  namespace: string,
  documentId: string,
  version: string,
  document: ReturnType<typeof saudiUnsignedDocument>,
  time: string,
) {
  return hex(
    JSON.stringify({
      namespace,
      document_id: documentId,
      credential_version: version,
      document: content(document),
      signing_time: time,
    }),
  );
}
async function saved(db: Knex, row: Record<string, any>) {
  const d = saudiUnsignedDocument(row.document);
  if (
    d.id !== row.document_id ||
    d.uuid !== row.uuid ||
    d.invoice_counter !== String(row.simulation_counter) ||
    d.previous_invoice_hash !== row.previous_invoice_hash ||
    fingerprint(
      row.namespace,
      row.document_id,
      row.credential_version,
      d,
      row.signing_time,
    ) !== row.command_digest ||
    hex(row.xml) !== row.xml_digest ||
    (await saudiInvoiceHash(row.xml)) !== row.invoice_hash
  )
    throw Error("Signed simulation artifact requires review");
  const preview = await prepareSaudiSandboxDocument(
    db,
    row.namespace,
    row.document_id,
    d,
  );
  if (preview.binding.snapshot_digest !== row.snapshot_digest)
    throw Error("Signed simulation artifact snapshot requires review");
  return {
    id: row.id as string,
    purpose: "persisted_signed_saudi_simulation_preparation" as const,
    submission_ready: false as const,
    authority_interoperability_verified: false as const,
    issuer_trust_verified: false as const,
    merchant_identity_verified: false as const,
    qr_phase: "not_generated" as const,
    xml: row.xml as string,
    invoice_hash: row.invoice_hash as string,
    uuid: row.uuid as string,
    simulation_counter: row.simulation_counter as number,
    previous_invoice_hash: row.previous_invoice_hash as string,
    chain_purpose: "simulation_only_not_authority_chain" as const,
    binding: {
      ...preview.binding,
      artifact_persisted: true as const,
      credential_version: row.credential_version as string,
    },
  };
}
/** One persisted artifact per snapshot. The simulation genesis/series is NOT a legal ICV/PIH chain.
 * document omits uuid/invoice_counter/previous_invoice_hash: this service assigns and pins them.
 */
export async function reserveSignedSaudiSimulationArtifact(
  db: Knex,
  command: {
    namespace: string;
    key: string;
    document_id: string;
    credential_version: string;
    document: unknown;
    signing_time: string;
  },
  keyring: Keyring = vaultConfiguration(),
) {
  if (
    !command ||
    Object.getPrototypeOf(command) !== Object.prototype ||
    Object.keys(command).sort().join() !==
      "credential_version,document,document_id,key,namespace,signing_time" ||
    typeof command.namespace !== "string" ||
    !/^[A-Za-z0-9_-]{1,100}$/.test(command.namespace) ||
    command.namespace !== keyring.installation ||
    typeof command.key !== "string" ||
    !/^[a-f0-9]{32}$/.test(command.key) ||
    typeof command.document_id !== "string" ||
    !/^zf_[a-f0-9]{32}$/.test(command.document_id) ||
    typeof command.credential_version !== "string" ||
    !/^zic_[a-f0-9]{32}$/.test(command.credential_version) ||
    typeof command.signing_time !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(command.signing_time)
  )
    throw Error("Invalid signed simulation artifact command");
  const input = command.document;
  if (
    !input ||
    typeof input !== "object" ||
    Object.getPrototypeOf(input) !== Object.prototype ||
    ["uuid", "invoice_counter", "previous_invoice_hash"].some((key) =>
      Object.prototype.hasOwnProperty.call(input, key),
    )
  )
    throw Error("Simulation artifact identity fields are server assigned");
  const provisional = saudiUnsignedDocument({
    ...input,
    uuid: "00000000-0000-4000-8000-000000000000",
    invoice_counter: "1",
    previous_invoice_hash: simulationArtifactGenesis,
  });
  if (provisional.id !== command.document_id)
    throw Error("Simulation artifact document identity differs");
  const commandDigest = fingerprint(
    command.namespace,
    command.document_id,
    command.credential_version,
    provisional,
    command.signing_time,
  );
  return db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='15s'",
    );
    await trx.raw(
      "select pg_advisory_xact_lock(hashtextextended(?,718490127))",
      ["zatca-simulation-artifact:" + command.namespace],
    );
    const existing = await trx("zatca_simulation_artifact")
      .where({ namespace: command.namespace, command_key: command.key })
      .first();
    if (existing) {
      if (existing.command_digest !== commandDigest)
        throw Error(
          "Signed simulation artifact command changed; do not replay",
        );
      return { ...(await saved(trx, existing)), created: false };
    }
    if (
      await trx("zatca_simulation_artifact")
        .where({
          namespace: command.namespace,
          document_id: command.document_id,
        })
        .first("id")
    )
      throw Error(
        "Signed simulation artifact already reserved for this snapshot",
      );
    const last = await trx("zatca_simulation_artifact")
      .where({ namespace: command.namespace })
      .orderBy("simulation_counter", "desc")
      .first();
    const counter = (last?.simulation_counter ?? 0) + 1;
    if (counter > 2147483647)
      throw Error("Simulation artifact counter limit reached");
    const d = saudiUnsignedDocument({
      ...provisional,
      uuid: randomUUID(),
      invoice_counter: String(counter),
      previous_invoice_hash: last?.invoice_hash ?? simulationArtifactGenesis,
    });
    const signed = await prepareSignedSaudiSandboxDocument(
      trx,
      {
        namespace: command.namespace,
        document_id: command.document_id,
        credential_version: command.credential_version,
        document: d,
        signing_time: command.signing_time,
      },
      keyring,
    );
    const row = {
      id: "zsa_" + randomUUID().replace(/-/g, ""),
      namespace: command.namespace,
      command_key: command.key,
      command_digest: commandDigest,
      document_id: command.document_id,
      snapshot_digest: signed.binding.snapshot_digest,
      credential_version: command.credential_version,
      uuid: d.uuid,
      simulation_counter: counter,
      previous_invoice_hash: d.previous_invoice_hash,
      invoice_hash: signed.invoice_hash,
      document: d,
      signing_time: command.signing_time,
      xml: signed.xml,
      xml_digest: hex(signed.xml),
    };
    await trx("zatca_simulation_artifact").insert({
      ...row,
      document: JSON.stringify(d),
    });
    return { ...(await saved(trx, row)), created: true };
  });
}
/** Historical read never decrypts a signing key and works after identity retirement. Sensitive fiscal XML: internal access only. */
export async function readSignedSaudiSimulationArtifact(
  db: Knex,
  namespace: string,
  id: string,
  keyring: Keyring = vaultConfiguration(),
) {
  reference(namespace, id, keyring);
  const row = await db("zatca_simulation_artifact")
    .where({ namespace, id })
    .first();
  if (!row) throw Error("Signed simulation artifact unavailable");
  return saved(db, row);
}
