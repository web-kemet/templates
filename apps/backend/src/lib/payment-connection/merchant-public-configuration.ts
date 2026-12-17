import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  merchantCheckoutInstallation,
  selectedMerchantConfiguration,
  merchantSessionConfiguration,
} from "./merchant-checkout";
export async function merchantPublicGatewayConfiguration(
  scope: MedusaContainer,
  gateway: "stripe" | "iyzico" | "moyasar",
) {
  try {
    const options = await selectedMerchantConfiguration(scope, gateway);
    return {
      enabled: true,
      mode: "test",
      provider_id: `pp_${gateway}_${gateway}`,
      ...(gateway !== "iyzico"
        ? { publishable_key: options.credentials.publishable_key }
        : {}),
      ...(gateway === "moyasar"
        ? { callback_url: options.origin + "/en/moyasar-return" }
        : {}),
    };
  } catch {
    return { enabled: false };
  }
}
export async function merchantIyzicoConfiguration(
  scope: MedusaContainer,
  cartId?: string,
) {
  const installation = merchantCheckoutInstallation();
  let options;
  if (cartId) {
    const { data } = await scope
      .resolve(ContainerRegistrationKeys.QUERY)
      .graph({
        entity: "cart",
        filters: { id: cartId },
        fields: [
          "payment_collection.payment_sessions.id",
          "payment_collection.payment_sessions.provider_id",
        ],
      });
    const sessions = data[0]?.payment_collection?.payment_sessions || [];
    if (
      data.length !== 1 ||
      sessions.length !== 1 ||
      sessions[0]?.provider_id !== "pp_iyzico_iyzico"
    )
      throw Error("Pinned iyzico session unavailable");
    options = await merchantSessionConfiguration(
      scope,
      "iyzico",
      sessions[0].id,
    );
  } else options = await selectedMerchantConfiguration(scope, "iyzico");
  return {
    enabled: true as const,
    mode: "test" as const,
    provider_id: "pp_iyzico_iyzico" as const,
    bridgeSecret: installation.bridgeSecret,
    options: {
      environment: "test" as const,
      ...("pin" in options && options.pin.configuration.refundIp
        ? { refundIp: options.pin.configuration.refundIp }
        : {}),
      apiKey: options.credentials.api_key,
      secretKey: options.credentials.secret_key,
      bindingSecret: options.bindingSecret,
      callbackUrl: options.origin + "/api/iyzico-return",
    },
  };
}
