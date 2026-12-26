import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { MedusaService } from "@medusajs/framework/utils";
import { Invoice } from "./models/invoice";
import { reserveSandboxFiscalSnapshot } from "../../lib/fiscal/sandbox-ledger";

import { prepareSaudiSandboxDocument } from "../../lib/fiscal/saudi-snapshot-preparation";

export default class ZatcaModuleService extends MedusaService({ Invoice }) {
  private readonly fiscalRepository: {
    getActiveManager(): { getConnection(): { getKnex(): Knex } };
  };
  constructor(container: Record<string, unknown>) {
    super(container);
    this.fiscalRepository =
      container.baseRepository as typeof this.fiscalRepository;
  }
  /** Internal preparation only. Does not issue an invoice or verify that an order was paid. */
  reserveSandboxSnapshot(
    command: Parameters<typeof reserveSandboxFiscalSnapshot>[1],
  ) {
    return reserveSandboxFiscalSnapshot(
      this.fiscalRepository.getActiveManager().getConnection().getKnex(),
      command,
    );
  }
  /** Internal read-only preview; never signs, issues or submits. */
  prepareSaudiSandboxDocument(
    namespace: string,
    documentId: string,
    document: unknown,
  ) {
    return prepareSaudiSandboxDocument(
      this.fiscalRepository.getActiveManager().getConnection().getKnex(),
      namespace,
      documentId,
      document,
    );
  }
}
