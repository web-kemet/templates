import { timingSafeEqual } from "node:crypto";
import { IyzicoClient } from "../integrations/iyzico/client";
export function nativeIyzicoTestConfiguration(
  env: NodeJS.ProcessEnv = process.env,
) {
  const flag = env.IYZICO_NATIVE_TEST_CHECKOUT_ENABLED;
  if (flag && !["true", "false"].includes(flag))
    throw Error("Invalid native iyzico test flag");
  if (flag !== "true") return { enabled: false as const };
  if (env.IYZICO_ENVIRONMENT && env.IYZICO_ENVIRONMENT !== "test")
    throw Error("Only iyzico sandbox environment is enabled");
  const apiKey = env.IYZICO_API_KEY || "",
    secretKey = env.IYZICO_SECRET_KEY || "",
    bindingSecret = env.IYZICO_BINDING_SECRET || "",
    bridgeSecret = env.IYZICO_CHECKOUT_BRIDGE_SECRET || "",
    callbackUrl = env.IYZICO_CALLBACK_URL || "";
  if (
    bindingSecret.length < 32 ||
    bridgeSecret.length < 32 ||
    new Set([apiKey, secretKey, bindingSecret, bridgeSecret]).size !== 4
  )
    throw Error("Independent iyzico sandbox credentials and bridge required");
  const url = new URL(callbackUrl);
  if (url.pathname !== "/api/iyzico-return")
    throw Error("Fixed iyzico storefront callback required");
  const options = {
    apiKey,
    secretKey,
    bindingSecret,
    callbackUrl,
    environment: "test" as const,
    ...(env.IYZICO_REFUND_REQUEST_IP
      ? { refundIp: env.IYZICO_REFUND_REQUEST_IP }
      : {}),
  };
  new IyzicoClient(options);
  return {
    enabled: true as const,
    provider_id: "pp_iyzico_iyzico" as const,
    mode: "test" as const,
    options,
    bridgeSecret,
  };
}
export function iyzicoBridgeAuthenticated(header: unknown, secret: string) {
  return (
    typeof header === "string" &&
    Buffer.byteLength(header) === Buffer.byteLength(secret) &&
    secret.length >= 32 &&
    timingSafeEqual(Buffer.from(header), Buffer.from(secret))
  );
}
