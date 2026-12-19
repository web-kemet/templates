import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from "node:crypto";
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { merchantEmailConfiguration } from "./configuration";
import type { MerchantMailKind } from "./delivery";
export const merchantEmailEvent = "merchant.auth_email_requested";
export type MailEnvelope = { iv: string; ciphertext: string; tag: string };
type MailConfiguration = { bridge: string; origin: string; from: string };
function material(config?: MailConfiguration) {
  const { bridge, origin, from } = config || merchantEmailConfiguration();
  return {
    key: Buffer.from(
      hkdfSync("sha256", bridge, origin, "merchant-auth-mail-v1", 32),
    ),
    aad: Buffer.from(`${origin}|${from}|v1`),
  };
}
export function sealMerchantMail(
  message: {
    email: string;
    kind: MerchantMailKind;
    token: string;
    locale: string;
    expires: number;
  },
  config?: MailConfiguration,
): MailEnvelope {
  const { key, aad } = material(config),
    iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(aad);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(message), "utf8"),
    cipher.final(),
  ]);
  return {
    iv: iv.toString("base64url"),
    ciphertext: ciphertext.toString("base64url"),
    tag: cipher.getAuthTag().toString("base64url"),
  };
}
export function openMerchantMail(
  envelope: MailEnvelope,
  config?: MailConfiguration,
) {
  if (
    !envelope ||
    typeof envelope.ciphertext !== "string" ||
    envelope.ciphertext.length > 10000 ||
    typeof envelope.iv !== "string" ||
    envelope.iv.length > 32 ||
    typeof envelope.tag !== "string" ||
    envelope.tag.length > 32
  )
    throw Error("Invalid mail envelope");
  const { key, aad } = material(config);
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(envelope.iv, "base64url"),
  );
  decipher.setAAD(aad);
  decipher.setAuthTag(Buffer.from(envelope.tag, "base64url"));
  const decoded = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertext, "base64url")),
    decipher.final(),
  ]);
  const data = JSON.parse(decoded.toString("utf8"));
  if (
    !["reset", "verify"].includes(data.kind) ||
    !["ar", "en", "tr"].includes(data.locale) ||
    typeof data.email !== "string" ||
    typeof data.token !== "string" ||
    typeof data.expires !== "number"
  )
    throw Error("Invalid mail contents");
  return data as {
    email: string;
    kind: MerchantMailKind;
    token: string;
    locale: string;
    expires: number;
  };
}
export async function enqueueMerchantMail(
  scope: MedusaContainer,
  email: string,
  kind: MerchantMailKind,
  token: string,
  locale: string,
  expires: number,
) {
  await scope.resolve(Modules.EVENT_BUS).emit({
    name: merchantEmailEvent,
    data: sealMerchantMail({ email, kind, token, locale, expires }),
  });
}
