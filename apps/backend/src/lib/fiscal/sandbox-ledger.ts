import { randomUUID } from "node:crypto";
import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import {
  sandboxFiscalSnapshot,
  fiscalSnapshotDigest,
  assertSandboxCredit,
} from "./sandbox-snapshot";

type Command = {
  namespace: string;
  key: string;
  order_id: string;
  kind: "invoice" | "credit_note";
  original_id?: string;
  snapshot: unknown;
};
function normalize(command: Command) {
  if (
    !command ||
    typeof command !== "object" ||
    Array.isArray(command) ||
    Object.getPrototypeOf(command) !== Object.prototype ||
    typeof command.namespace !== "string" ||
    typeof command.key !== "string" ||
    typeof command.order_id !== "string" ||
    typeof command.kind !== "string" ||
    Object.keys(command).some(
      (key) =>
        ![
          "namespace",
          "key",
          "order_id",
          "kind",
          "original_id",
          "snapshot",
        ].includes(key),
    ) ||
    !/^[A-Za-z0-9_-]{1,100}$/.test(command.namespace) ||
    !/^[a-f0-9]{32}$/.test(command.key) ||
    !/^order_[A-Za-z0-9]{1,100}$/.test(command.order_id) ||
    !["invoice", "credit_note"].includes(command.kind) ||
    (command.kind === "invoice"
      ? command.original_id !== undefined
      : typeof command.original_id !== "string" ||
        !/^zf_[a-f0-9]{32}$/.test(command.original_id))
  )
    throw Error("Invalid sandbox fiscal command");
  return {
    namespace: command.namespace,
    key: command.key,
    order_id: command.order_id,
    kind: command.kind,
    original_id: command.original_id ?? null,
    snapshot: sandboxFiscalSnapshot(command.snapshot),
  };
}
function stored(row: Record<string, any>) {
  const normalized = normalize({
    namespace: row.sandbox_namespace,
    key: row.sandbox_key,
    order_id: row.order_id,
    kind: row.document_kind,
    ...(row.sandbox_original_id
      ? { original_id: row.sandbox_original_id }
      : {}),
    snapshot: row.snapshot,
  });
  if (
    row.environment !== "sandbox" ||
    row.status !== "draft" ||
    row.authority_reference !== null ||
    row.deleted_at !== null ||
    !Number.isInteger(row.sandbox_number) ||
    row.sandbox_number < 1 ||
    row.sandbox_digest !== fiscalSnapshotDigest(normalized)
  )
    throw Error("Sandbox fiscal history requires review");
  return normalized;
}
/** Internal sandbox-only reservation. No route, authority call, signing key, invoice email or money movement. */
export async function reserveSandboxFiscalSnapshot(db: Knex, command: Command) {
  const input = normalize(command),
    digest = fiscalSnapshotDigest(input);
  return db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='15s'",
    );
    // One bounded merchant series: serializes idempotency, numbering and credit caps.
    await trx.raw(
      "select pg_advisory_xact_lock(hashtextextended(?, 718490123))",
      ["sandbox-fiscal:" + input.namespace],
    );
    const previous = await trx("zatca_invoice")
      .where({ sandbox_namespace: input.namespace, sandbox_key: input.key })
      .first();
    if (previous) {
      stored(previous);
      if (previous.sandbox_digest !== digest)
        throw Error("Sandbox fiscal command changed; do not replay");
      return {
        id: previous.id as string,
        number: previous.sandbox_number as number,
        digest,
        created: false,
      };
    }
    if (input.kind === "credit_note") {
      const original = await trx("zatca_invoice")
        .where({
          id: input.original_id!,
          sandbox_namespace: input.namespace,
          order_id: input.order_id,
          document_kind: "invoice",
        })
        .forUpdate()
        .first();
      if (!original) throw Error("Original sandbox fiscal invoice unavailable");
      const originalSnapshot = stored(original).snapshot;
      const credits = await trx("zatca_invoice")
        .where({ sandbox_original_id: original.id })
        .limit(1001);
      if (credits.length >= 1000)
        throw Error("Sandbox fiscal credit history limit reached");
      assertSandboxCredit(
        originalSnapshot,
        credits.map((row) => stored(row).snapshot),
        input.snapshot,
      );
    } else {
      // One original sandbox snapshot per order/series. A new key is not a new invoice.
      if (
        await trx("zatca_invoice")
          .where({
            sandbox_namespace: input.namespace,
            order_id: input.order_id,
            document_kind: "invoice",
          })
          .whereNotNull("sandbox_number")
          .first("id")
      )
        throw Error(
          "Original sandbox invoice already reserved; use its original command key",
        );
    }
    const counter = await trx.raw(
      `insert into zatca_sandbox_counter(namespace,last_number) values(?,1)
      on conflict(namespace) do update set last_number=zatca_sandbox_counter.last_number+1 returning last_number`,
      [input.namespace],
    );
    const number = Number(counter.rows[0].last_number),
      id = "zf_" + randomUUID().replace(/-/g, "");
    await trx("zatca_invoice").insert({
      id,
      order_id: input.order_id,
      document_kind: input.kind,
      status: "draft",
      environment: "sandbox",
      snapshot: JSON.stringify(input.snapshot),
      authority_reference: null,
      sandbox_namespace: input.namespace,
      sandbox_key: input.key,
      sandbox_number: number,
      sandbox_digest: digest,
      sandbox_original_id: input.original_id,
    });
    return { id, number, digest, created: true };
  });
}

/** Read-only, namespace-scoped internal access with full persisted digest checks. */
export async function readSandboxFiscalSnapshot(
  db: Knex,
  namespace: string,
  id: string,
) {
  if (
    typeof namespace !== "string" ||
    !/^[A-Za-z0-9_-]{1,100}$/.test(namespace) ||
    typeof id !== "string" ||
    !/^zf_[a-f0-9]{32}$/.test(id)
  )
    throw Error("Invalid sandbox fiscal reference");
  const row = await db("zatca_invoice")
    .where({ id, sandbox_namespace: namespace })
    .first();
  if (!row) throw Error("Sandbox fiscal snapshot unavailable");
  const normalized = stored(row);
  return {
    ...normalized,
    id: row.id as string,
    number: row.sandbox_number as number,
    digest: row.sandbox_digest as string,
  };
}
