import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { readSandboxFiscalSnapshot } from "./sandbox-ledger";
import { sandboxFiscalSnapshot } from "./sandbox-snapshot";
import {
  saudiUnsignedDocument,
  buildSaudiUnsignedPreparation,
} from "./saudi-unsigned-document";

type SaudiDocument = ReturnType<typeof saudiUnsignedDocument>;

/** Lossless address encoding for NEW structured sandbox reservations, not a display address.
 * Existing free-text snapshots are intentionally not guessed, parsed or rewritten.
 */
function projectedParty(p: SaudiDocument["seller"]) {
  const a = p.address;
  return {
    name: p.name,
    vat_number: p.vat_number,
    address: JSON.stringify([
      "saudi_address_v1",
      a.street,
      a.building,
      a.district,
      a.city,
      a.postal_code,
      a.country,
      a.additional_number ?? null,
      p.commercial_registration,
    ]),
  };
}

/** Strict projection for reserving NEW sandbox snapshots with structured Saudi parties.
 * Input has already allocated paid totals; this does not establish that an order was paid.
 */
export function saudiUnsignedSnapshot(raw: unknown) {
  const d = saudiUnsignedDocument(raw);
  if (d.prepaid_minor !== "0")
    throw Error("Sandbox snapshot does not bind prepayment allocations");
  return sandboxFiscalSnapshot({
    schema: 1,
    purpose: "sandbox_preparation_not_issued",
    currency: "sar",
    supplier: projectedParty(d.seller),
    ...(d.buyer ? { buyer: projectedParty(d.buyer) } : {}),
    lines: d.lines.map(({ id, quantity, net_minor, tax_minor }) => ({
      id,
      quantity,
      net_minor,
      tax_minor,
    })),
    net_minor: d.net_minor,
    tax_minor: d.tax_minor,
    gross_minor: d.gross_minor,
  });
}

/** Read-only unsigned preview bound to a persisted immutable sandbox record.
 * No signing, issuance, outbox insertion, chain advancement or authority call.
 */
export async function prepareSaudiSandboxDocument(
  db: Knex,
  namespace: string,
  documentId: string,
  raw: unknown,
) {
  const d = saudiUnsignedDocument(raw);
  const projected = saudiUnsignedSnapshot(d);
  return db.transaction(async (trx) => {
    await trx.raw(
      "set local lock_timeout='5s';set local statement_timeout='15s'",
    );
    const reserved = await readSandboxFiscalSnapshot(
      trx,
      namespace,
      documentId,
    );
    if (
      d.id !== reserved.id ||
      d.kind !== reserved.kind ||
      JSON.stringify(projected) !== JSON.stringify(reserved.snapshot) ||
      (d.original_invoice_id ?? null) !== reserved.original_id
    )
      throw Error(
        "Saudi unsigned preparation differs from reserved sandbox snapshot",
      );
    if (reserved.original_id) {
      const original = await readSandboxFiscalSnapshot(
        trx,
        namespace,
        reserved.original_id,
      );
      if (
        original.kind !== "invoice" ||
        original.order_id !== reserved.order_id
      )
        throw Error("Saudi sandbox original reference requires review");
    }
    return {
      ...buildSaudiUnsignedPreparation(d),
      binding: {
        namespace: reserved.namespace,
        document_id: reserved.id,
        order_id: reserved.order_id,
        snapshot_digest: reserved.digest,
        preparation_number: reserved.number,
        purpose: "sandbox_preparation_not_issued" as const,
        artifact_persisted: false as const,
        scope: "parties_addresses_lines_totals_original_reference" as const,
      },
    };
  });
}
