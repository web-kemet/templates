import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { vaultConfiguration } from "../payment-connection/vault";
import { prepareSaudiSandboxDocument } from "./saudi-snapshot-preparation";
import { readZatcaSimulationIdentity } from "./zatca-identity-repository";
import {
  openZatcaIdentityField,
  openZatcaSimulationPrivateKey,
} from "./zatca-identity-vault";
import { saudiUnsignedDocument } from "./saudi-unsigned-document";
import { signSaudiSimulationPreparation } from "./saudi-xml-signature";

/** Internal signed preview, never an issuer/submission adapter. All authority gates remain closed. */
export async function prepareSignedSaudiSandboxDocument(
  db: Knex,
  command: {
    namespace: string;
    document_id: string;
    credential_version: string;
    document: unknown;
    signing_time: string;
  },
  keyring: ReturnType<typeof vaultConfiguration> = vaultConfiguration(),
) {
  if (
    !command ||
    Object.getPrototypeOf(command) !== Object.prototype ||
    Object.keys(command).sort().join() !==
      "credential_version,document,document_id,namespace,signing_time" ||
    typeof command.namespace !== "string" ||
    command.namespace !== keyring.installation ||
    typeof command.credential_version !== "string" ||
    !/^zic_[a-f0-9]{32}$/.test(command.credential_version)
  )
    throw Error("Invalid signed Saudi sandbox preparation command");
  const d = saudiUnsignedDocument(command.document);
  return db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='15s'",
    );
    const context = {
      installation: command.namespace,
      version: command.credential_version,
    };
    const row = await trx("zatca_simulation_identity")
      .where(context)
      .forUpdate()
      .first();
    if (!row || row.retired_at)
      throw Error("Active Saudi simulation identity unavailable");
    const identity = await readZatcaSimulationIdentity(
      trx,
      context.installation,
      context.version,
      keyring,
    );
    if (
      identity.identity.vat_number !== d.seller.vat_number ||
      identity.identity.organization !== d.seller.name ||
      identity.identity.invoice_type[d.invoice_type === "standard" ? 0 : 1] !==
        "1"
    )
      throw Error("Saudi document differs from signing identity");
    const enrollment = await trx("zatca_simulation_enrollment")
      .where({ ...context, state: "issued_pending_validation" })
      .whereNull("credentials_retired_at")
      .first();
    if (!enrollment)
      throw Error("Saudi simulation enrollment evidence unavailable");
    const preview = await prepareSaudiSandboxDocument(
      trx,
      command.namespace,
      command.document_id,
      d,
    );
    const token = openZatcaIdentityField(
      enrollment.sealed_token,
      { ...context, field: "binary_security_token" },
      keyring,
    );
    const privateKey = openZatcaSimulationPrivateKey(
      row.sealed_private_key,
      context,
      keyring,
    );
    const signed = await signSaudiSimulationPreparation(
      d,
      privateKey,
      token,
      command.signing_time,
    );
    return {
      ...signed,
      binding: {
        ...preview.binding,
        credential_version: context.version,
        authority_interoperability_verified: false as const,
      },
    };
  });
}
