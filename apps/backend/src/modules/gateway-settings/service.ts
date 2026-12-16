import { MedusaService } from "@medusajs/framework/utils";
import { GatewayConnection } from "./models/gateway-connection";
import { GatewayCredentialVersion } from "./models/gateway-credential-version";
import { GatewayConnectionAudit } from "./models/gateway-connection-audit";
export default class GatewaySettingsService extends MedusaService({
  GatewayConnection,
  GatewayCredentialVersion,
  GatewayConnectionAudit,
}) {}
