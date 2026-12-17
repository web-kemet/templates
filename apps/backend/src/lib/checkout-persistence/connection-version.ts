import type { Knex } from "@medusajs/framework/mikro-orm/knex";

/** Internal metadata only. Neither a snapshot nor a matching revision grants admission. */
export type AdmissionConnectionVersion = Readonly<{
  schema: "admission-connection-v1";
  connection_id: "nowpayments";
  installation_id: string;
  revision: number;
  credential_version_id: string;
  vault_key_id: string;
  state: "enabled" | "draining";
}>;
function unavailable(): never {
  throw Error("Admission connection version unavailable or changed");
}
function valid(value: AdmissionConnectionVersion): boolean {
  return Boolean(
    value &&
    value.schema === "admission-connection-v1" &&
    value.connection_id === "nowpayments" &&
    ["enabled", "draining"].includes(value.state) &&
    /^[A-Za-z0-9_-]{1,100}$/.test(value.installation_id) &&
    Number.isSafeInteger(value.revision) &&
    value.revision >= 1 &&
    value.revision <= 2147483647 &&
    /^gcv_[A-Za-z0-9]+$/.test(value.credential_version_id) &&
    /^[A-Za-z0-9_-]{1,100}$/.test(value.vault_key_id),
  );
}
/**
 * Lock order: singleton connection, then immutable credential metadata. Locks live until
 * the CALLER'S transaction ends. No nested transaction/automatic retry/activation occurs.
 * This uses no ciphertext, decrypted key, secret fingerprint, env loader or network.
 *
 * READ COMMITTED is required so a row changed before a waiting lock is acquired is read
 * freshly. Caller must set an appropriate lock_timeout and keep external I/O outside this
 * transaction. Draining requires a previously pinned invoice at the immediately
 * preceding issuance revision plus a durable drain-start audit; unbound legacy
 * sessions remain refused. This helper never authorizes a new invoice while draining.
 */
export async function lockAdmissionConnectionVersion(
  trx: Knex.Transaction,
  installationId: string,
  expected?: AdmissionConnectionVersion,
  invoiceSessionId?: string,
): Promise<AdmissionConnectionVersion> {
  if (
    trx?.isTransaction !== true ||
    !/^[A-Za-z0-9_-]{1,100}$/.test(installationId) ||
    (expected !== undefined &&
      (!valid(expected) || expected.installation_id !== installationId))
  )
    unavailable();
  const isolation = await trx.raw(
    "select current_setting('transaction_isolation') as isolation",
  );
  if (isolation.rows[0]?.isolation !== "read committed") unavailable();
  const connection = await trx("gateway_connection")
    .select("id", "revision", "state", "credential_version_id", "deleted_at")
    .where({ id: "nowpayments" })
    .forUpdate()
    .first();
  if (
    !connection ||
    connection.deleted_at ||
    !["enabled", ...(invoiceSessionId ? ["draining"] : [])].includes(
      connection.state,
    ) ||
    !Number.isSafeInteger(connection.revision) ||
    connection.revision < 1 ||
    connection.revision > 2147483647 ||
    typeof connection.credential_version_id !== "string" ||
    !/^gcv_[A-Za-z0-9]+$/.test(connection.credential_version_id)
  )
    unavailable();
  if (invoiceSessionId) {
    const pin = await trx("gateway_invoice_configuration")
      .where({ session_id: invoiceSessionId })
      .first();
    const expectedRevision =
      connection.state === "draining"
        ? connection.revision - 1
        : connection.revision;
    if (
      !pin ||
      pin.installation_id !== installationId ||
      pin.credential_version_id !== connection.credential_version_id ||
      pin.issuance_revision !== expectedRevision
    )
      unavailable();
    if (
      connection.state === "draining" &&
      !(await trx("gateway_invoice_drain_audit")
        .where({
          operation: "drain_started",
          revision: connection.revision,
          credential_version_id: connection.credential_version_id,
        })
        .first())
    )
      unavailable();
  }
  const credential = await trx("gateway_credential_version")
    .select("id", "installation_id", "gateway", "key_id", "deleted_at")
    .where({ id: connection.credential_version_id })
    .forShare()
    .first();
  if (
    !credential ||
    credential.deleted_at ||
    credential.gateway !== "nowpayments" ||
    credential.installation_id !== installationId ||
    typeof credential.key_id !== "string"
  )
    unavailable();
  const version: AdmissionConnectionVersion = Object.freeze({
    schema: "admission-connection-v1",
    connection_id: "nowpayments",
    installation_id: credential.installation_id,
    revision: connection.revision,
    credential_version_id: credential.id,
    vault_key_id: credential.key_id,
    state: connection.state,
  });
  if (!valid(version)) unavailable();
  if (
    expected &&
    Object.keys(version).some((key) => version[key] !== expected[key])
  )
    unavailable();
  return version;
}
