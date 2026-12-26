import { randomUUID } from "node:crypto";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { fiscalSnapshotDigest } from "./sandbox-snapshot";
import {
  createZatcaSimulationClient,
  zatcaSimulationRequest,
  type ZatcaSimulationResult,
} from "./zatca-simulation-client";
function identifier(namespace: unknown, id?: unknown) {
  if (
    typeof namespace !== "string" ||
    !/^[A-Za-z0-9_-]{1,100}$/.test(namespace) ||
    (id !== undefined &&
      (typeof id !== "string" || !/^zs_[a-f0-9]{32}$/.test(id)))
  )
    throw Error("Invalid simulation submission identity");
}
function fingerprint(row: Record<string, any>) {
  return fiscalSnapshotDigest({
    namespace: row.namespace,
    document_id: row.document_id,
    document_digest: row.document_digest,
    credential_version: row.credential_version,
    operation: row.operation,
    body: row.request_body,
  });
}
function summary(row: Record<string, any>, attempt?: Record<string, any>) {
  return {
    id: row.id as string,
    document_id: row.document_id as string,
    environment: "simulation" as const,
    state: (attempt?.state || "prepared") as string,
    dispatch_started: !!attempt,
    reconciliation_required:
      !!attempt &&
      ["dispatching", "unconfirmed", "authentication_failed"].includes(
        attempt.state,
      ),
    automatic_retry_allowed: false as const,
  };
}
/** Opaque payload staging only: caller must validate XML/signature, snapshot binding and correct simulation CSID before use. */
export async function reserveZatcaSimulationSubmission(db: Knex, raw: unknown) {
  if (
    !raw ||
    typeof raw !== "object" ||
    Array.isArray(raw) ||
    Object.getPrototypeOf(raw) !== Object.prototype ||
    Object.keys(raw).sort().join() !==
      "credential_version,document_id,key,namespace,submission"
  )
    throw Error("Invalid simulation submission command");
  const input = raw as Record<string, unknown>;
  identifier(input.namespace);
  if (
    typeof input.key !== "string" ||
    !/^[a-f0-9]{32}$/.test(input.key) ||
    typeof input.document_id !== "string" ||
    !/^zf_[a-f0-9]{32}$/.test(input.document_id) ||
    typeof input.credential_version !== "string" ||
    !/^[A-Za-z0-9_-]{1,100}$/.test(input.credential_version)
  )
    throw Error("Invalid simulation submission command");
  const request = zatcaSimulationRequest(input.submission);
  return db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='15s'",
    );
    await trx.raw(
      "select pg_advisory_xact_lock(hashtextextended(?,718490124))",
      ["zatca-simulation:" + input.namespace],
    );
    const document = await trx("zatca_invoice")
      .where({
        id: input.document_id,
        sandbox_namespace: input.namespace,
        environment: "sandbox",
        status: "draft",
      })
      .whereNotNull("sandbox_number")
      .first();
    if (!document) throw Error("Numbered sandbox snapshot unavailable");
    const row = {
      id: "zs_" + randomUUID().replace(/-/g, ""),
      namespace: input.namespace,
      command_key: input.key,
      document_id: document.id,
      document_digest: document.sandbox_digest,
      credential_version: input.credential_version,
      operation: request.operation,
      uuid: JSON.parse(request.body).uuid.toLowerCase(),
      request_body: request.body,
    };
    const request_digest = fingerprint(row);
    const existing = await trx("zatca_simulation_request")
      .where({ namespace: input.namespace, command_key: input.key })
      .first();
    if (existing) {
      if (
        existing.request_digest !== fingerprint(existing) ||
        existing.request_digest !== request_digest
      )
        throw Error("Simulation submission changed; review instead of replay");
      return summary(
        existing,
        await trx("zatca_simulation_attempt")
          .where({ request_id: existing.id })
          .first(),
      );
    }
    // A new command key cannot bypass duplicate document/UUID protection.
    const phase = request.operation === "compliance" ? "compliance" : "invoice";
    if (
      await trx("zatca_simulation_request")
        .where({ namespace: input.namespace, phase })
        .andWhere((builder) =>
          builder
            .where({ document_id: document.id })
            .orWhere({ uuid: row.uuid }),
        )
        .first("id")
    )
      throw Error(
        "Simulation document/UUID already staged; use original command",
      );
    await trx("zatca_simulation_request").insert({ ...row, request_digest });
    return summary(row);
  });
}
export async function readZatcaSimulationSubmission(
  db: Knex,
  namespace: string,
  id: string,
) {
  identifier(namespace, id);
  const row = await db("zatca_simulation_request")
    .where({ id, namespace })
    .first();
  if (!row) throw Error("Simulation submission unavailable");
  return summary(
    row,
    await db("zatca_simulation_attempt").where({ request_id: id }).first(),
  );
}
/** At most one application dispatch attempt. A process crash/unknown outcome is NOT permission to resend. No automatic worker is registered. */
export async function dispatchZatcaSimulationSubmission(
  db: Knex,
  namespace: string,
  id: string,
  resolveCredentials: (version: string) => Promise<unknown>,
  transport: typeof fetch = fetch,
) {
  identifier(namespace, id);
  const claim = await db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='15s'",
    );
    const row = await trx("zatca_simulation_request")
      .where({ id, namespace })
      .forUpdate()
      .first();
    if (!row) throw Error("Simulation submission unavailable");
    const previous = await trx("zatca_simulation_attempt")
      .where({ request_id: id })
      .first();
    if (previous) return { row, previous, claimed: false };
    if (row.request_digest !== fingerprint(row))
      throw Error("Simulation submission integrity requires review");
    await trx("zatca_simulation_attempt").insert({ request_id: id });
    return { row, previous: undefined, claimed: true };
  }); // Durable intent COMMITTED before credential resolution or network I/O.
  if (!claim.claimed) return summary(claim.row, claim.previous);
  let result: ZatcaSimulationResult;
  try {
    const credentials = await resolveCredentials(claim.row.credential_version);
    const payload = JSON.parse(claim.row.request_body);
    result = await createZatcaSimulationClient(credentials, transport).submit({
      operation: claim.row.operation,
      invoice_hash: payload.invoiceHash,
      uuid: payload.uuid,
      invoice: payload.invoice,
    });
  } catch {
    result = {
      environment: "simulation",
      outcome: "unconfirmed",
      automatic_retry_allowed: false,
    };
  }
  try {
    await db("zatca_simulation_attempt")
      .where({ request_id: id, state: "dispatching" })
      .update({
        state: result.outcome,
        result: JSON.stringify(result),
        completed_at: db.fn.now(),
      });
  } catch {
    // Preserve dispatch intent even if the authority accepted but result storage failed.
    throw Error(
      "Simulation dispatch outcome needs reconciliation; do not resend",
    );
  }
  return readZatcaSimulationSubmission(db, namespace, id);
}
