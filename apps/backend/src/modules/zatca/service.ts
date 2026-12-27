import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { MedusaService } from "@medusajs/framework/utils";
import { Invoice } from "./models/invoice";
import { reserveSandboxFiscalSnapshot } from "../../lib/fiscal/sandbox-ledger";

import { prepareSaudiSandboxDocument } from "../../lib/fiscal/saudi-snapshot-preparation";

import {
  reserveZatcaSimulationIdentity,
  readZatcaSimulationIdentity,
  retireZatcaSimulationIdentity,
} from "../../lib/fiscal/zatca-identity-repository";

import {
  enrollZatcaSimulationIdentity,
  readZatcaSimulationEnrollment,
} from "../../lib/fiscal/zatca-simulation-enrollment";

import { prepareSignedSaudiSandboxDocument } from "../../lib/fiscal/saudi-signed-snapshot";

import {
  reserveSignedSaudiSimulationArtifact,
  readSignedSaudiSimulationArtifact,
} from "../../lib/fiscal/saudi-simulation-artifact";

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
  reserveSimulationIdentity(
    command: Parameters<typeof reserveZatcaSimulationIdentity>[1],
  ) {
    return reserveZatcaSimulationIdentity(
      this.fiscalRepository.getActiveManager().getConnection().getKnex(),
      command,
    );
  }
  readSimulationIdentity(installation: string, version: string) {
    return readZatcaSimulationIdentity(
      this.fiscalRepository.getActiveManager().getConnection().getKnex(),
      installation,
      version,
    );
  }
  retireSimulationIdentity(installation: string, version: string) {
    return retireZatcaSimulationIdentity(
      this.fiscalRepository.getActiveManager().getConnection().getKnex(),
      installation,
      version,
    );
  }
  enrollSimulationIdentity(
    command: Parameters<typeof enrollZatcaSimulationIdentity>[1],
  ) {
    return enrollZatcaSimulationIdentity(
      this.fiscalRepository.getActiveManager().getConnection().getKnex(),
      command,
    );
  }
  readSimulationEnrollment(installation: string, version: string) {
    return readZatcaSimulationEnrollment(
      this.fiscalRepository.getActiveManager().getConnection().getKnex(),
      installation,
      version,
    );
  }
  prepareSignedSimulationDocument(
    command: Parameters<typeof prepareSignedSaudiSandboxDocument>[1],
  ) {
    return prepareSignedSaudiSandboxDocument(
      this.fiscalRepository.getActiveManager().getConnection().getKnex(),
      command,
    );
  }
  reserveSignedSimulationArtifact(
    command: Parameters<typeof reserveSignedSaudiSimulationArtifact>[1],
  ) {
    return reserveSignedSaudiSimulationArtifact(
      this.fiscalRepository.getActiveManager().getConnection().getKnex(),
      command,
    );
  }
  readSignedSimulationArtifact(namespace: string, id: string) {
    return readSignedSaudiSimulationArtifact(
      this.fiscalRepository.getActiveManager().getConnection().getKnex(),
      namespace,
      id,
    );
  }
}
