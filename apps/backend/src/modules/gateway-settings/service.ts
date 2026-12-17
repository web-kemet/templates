import type { Knex } from "@medusajs/framework/mikro-orm/knex";
import { MedusaService } from "@medusajs/framework/utils";
import { GatewayConnection } from "./models/gateway-connection";
import { GatewayCredentialVersion } from "./models/gateway-credential-version";
import { GatewayConnectionAudit } from "./models/gateway-connection-audit";
export default class GatewaySettingsService extends MedusaService({
  GatewayConnection,
  GatewayCredentialVersion,
  GatewayConnectionAudit,
}) {
  private readonly checkoutRepository: {
    getActiveManager(): { getConnection(): { getKnex(): Knex } };
  };
  constructor(container: Record<string, unknown>) {
    super(container);
    this.checkoutRepository =
      container.baseRepository as typeof this.checkoutRepository;
  }
  /** Module-local shared database handle for the credential-bound provider adapter. */
  merchantCheckoutDatabase(): Knex {
    return this.checkoutRepository.getActiveManager().getConnection().getKnex();
  }
}
