import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
export type CredentialField =
  | "email_api_key"
  | "api_key"
  | "ipn_secret"
  | "invoice_binding_secret"
  | "merchant_secret";
export type VaultContext = {
  installation: string;
  emailProvider?: "brevo" | "sendgrid";
  emailFrom?: string;
  version: string;
  field: CredentialField;
  invoiceSessionId?: string;
  gateway?: "stripe" | "iyzico" | "moyasar";
  environment?: "test" | "live";
  credentialName?: string;
};
export type SealedCredential = {
  schema: 1;
  key_id: string;
  nonce: string;
  tag: string;
  ciphertext: string;
};
const identifier = /^[A-Za-z0-9_-]{1,100}$/;
export function vaultConfiguration(env: NodeJS.ProcessEnv = process.env) {
  const installation = env.PAYMENT_INSTALLATION_ID || "";
  const active = env.PAYMENT_CREDENTIAL_ACTIVE_KEY_ID || "";
  if (!identifier.test(installation) || !identifier.test(active))
    throw Error("Payment vault unavailable");
  let input: unknown;
  try {
    input = JSON.parse(env.PAYMENT_CREDENTIAL_KEYS || "");
  } catch {
    throw Error("Payment vault unavailable");
  }
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    Object.keys(input).length > 10
  )
    throw Error("Payment vault unavailable");
  const keys = new Map<string, Buffer>();
  for (const [name, raw] of Object.entries(input)) {
    if (
      !identifier.test(name) ||
      typeof raw !== "string" ||
      !/^[A-Za-z0-9+/]{43}=$/.test(raw)
    )
      throw Error("Payment vault unavailable");
    const key = Buffer.from(raw, "base64");
    if (
      [
        env.JWT_SECRET,
        env.COOKIE_SECRET,
        env.MERCHANT_AUTH_BRIDGE_SECRET,
        env.BREVO_API_KEY,
      ].some(
        (secret) =>
          secret &&
          (secret === raw ||
            secret === key.toString("base64url") ||
            secret === key.toString("hex")),
      )
    )
      throw Error("Payment vault unavailable");
    if (
      key.length !== 32 ||
      key.toString("base64") !== raw ||
      [...keys.values()].some((v) => v.equals(key))
    )
      throw Error("Payment vault unavailable");
    keys.set(name, key);
  }
  if (!keys.has(active)) throw Error("Payment vault unavailable");
  return { installation, active, keys };
}
function aad(context: VaultContext) {
  if (
    !identifier.test(context.installation) ||
    !/^gcv_[a-f0-9]{32}$/.test(context.version) ||
    ![
      "api_key",
      "email_api_key",
      "ipn_secret",
      "invoice_binding_secret",
      "merchant_secret",
    ].includes(context.field) ||
    (context.field === "email_api_key" &&
      (!["brevo", "sendgrid"].includes(context.emailProvider || "") ||
        typeof context.emailFrom !== "string" ||
        !context.emailFrom ||
        context.emailFrom.length > 254 ||
        /[\r\n]/.test(context.emailFrom))) ||
    (context.field === "invoice_binding_secret" &&
      !/^payses_[A-Za-z0-9]+$/.test(context.invoiceSessionId || "")) ||
    (context.field === "merchant_secret" &&
      (!["stripe", "iyzico", "moyasar"].includes(context.gateway || "") ||
        !["test", "live"].includes(context.environment || "") ||
        ![
          "api_key",
          "secret_key",
          "publishable_key",
          "webhook_secret",
          "webhook_verification_code",
        ].includes(context.credentialName || "")))
  )
    throw Error("Payment vault unavailable");
  return Buffer.from(
    JSON.stringify([
      1,
      context.field === "email_api_key"
        ? "customer-email"
        : context.field === "merchant_secret"
          ? context.gateway
          : "nowpayments",
      context.installation,
      context.version,
      context.field,
      ...(context.field === "email_api_key"
        ? [context.emailProvider, context.emailFrom]
        : []),
      ...(context.field === "invoice_binding_secret"
        ? [context.invoiceSessionId]
        : []),
      ...(context.field === "merchant_secret"
        ? [context.environment, context.credentialName]
        : []),
    ]),
  );
}
export function validateGatewaySecrets(api: unknown, ipn: unknown) {
  if (
    typeof api !== "string" ||
    !/^[A-Za-z0-9_-]{16,256}$/.test(api) ||
    typeof ipn !== "string" ||
    ipn.length < 32 ||
    ipn.length > 512 ||
    /[\x00-\x20\x7f]/.test(ipn) ||
    api === ipn
  )
    throw Error("Invalid gateway credentials");
  return { api_key: api, ipn_secret: ipn };
}
export function sealCredential(
  value: string,
  context: VaultContext,
  env: NodeJS.ProcessEnv = process.env,
): SealedCredential {
  const config = vaultConfiguration(env);
  if (
    config.installation !== context.installation ||
    !value ||
    value.length > 512
  )
    throw Error("Payment vault unavailable");
  const nonce = randomBytes(12),
    cipher = createCipheriv(
      "aes-256-gcm",
      config.keys.get(config.active)!,
      nonce,
    );
  cipher.setAAD(aad(context));
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return {
    schema: 1,
    key_id: config.active,
    nonce: nonce.toString("base64url"),
    tag: cipher.getAuthTag().toString("base64url"),
    ciphertext: data.toString("base64url"),
  };
}
export function openCredential(
  envelope: SealedCredential,
  context: VaultContext,
  env: NodeJS.ProcessEnv = process.env,
) {
  try {
    const config = vaultConfiguration(env);
    if (
      config.installation !== context.installation ||
      envelope?.schema !== 1 ||
      !config.keys.has(envelope.key_id) ||
      !/^[A-Za-z0-9_-]{16}$/.test(envelope.nonce) ||
      !/^[A-Za-z0-9_-]{22}$/.test(envelope.tag) ||
      !/^[A-Za-z0-9_-]{1,2731}$/.test(envelope.ciphertext)
    )
      throw Error();
    const decipher = createDecipheriv(
      "aes-256-gcm",
      config.keys.get(envelope.key_id)!,
      Buffer.from(envelope.nonce, "base64url"),
    );
    decipher.setAAD(aad(context));
    decipher.setAuthTag(Buffer.from(envelope.tag, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(envelope.ciphertext, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw Error("Payment vault unavailable");
  }
}
