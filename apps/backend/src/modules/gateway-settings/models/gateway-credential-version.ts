import { model } from "@medusajs/framework/utils";
/** Immutable encrypted version; never serialize through a merchant API. */
export const GatewayCredentialVersion = model.define(
  "gateway_credential_version",
  {
    id: model.id({ prefix: "gcv" }).primaryKey(),
    installation_id: model.text(),
    gateway: model.enum(["nowpayments"]),
    key_id: model.text(),
    sealed_api_key: model.json(),
    sealed_ipn_secret: model.json(),
    actor_id: model.text(),
  },
);
