/** Purpose-separated fiscal envelopes. Uses the existing installation keyring, not new env secrets. */
import {
  createCipheriv,
  createDecipheriv,
  createPrivateKey,
  randomBytes,
} from "node:crypto";
import type { KeyObject } from "node:crypto";
import type {
  SealedCredential,
  vaultConfiguration,
} from "../payment-connection/vault";
import { createZatcaSimulationIdentity } from "./zatca-simulation-identity";

type Keyring = ReturnType<typeof vaultConfiguration>;
export type FiscalIdentityContext = {
  installation: string;
  version: string;
  field: "private_key" | "binary_security_token" | "secret";
};
function aad(context: FiscalIdentityContext, keyring: Keyring) {
  if (
    !context ||
    Object.getPrototypeOf(context) !== Object.prototype ||
    Object.keys(context).sort().join() !== "field,installation,version" ||
    !/^[A-Za-z0-9_-]{1,100}$/.test(context.installation) ||
    context.installation !== keyring.installation ||
    !/^zic_[a-f0-9]{32}$/.test(context.version) ||
    !["private_key", "binary_security_token", "secret"].includes(context.field)
  )
    throw Error("ZATCA identity vault unavailable");
  return Buffer.from(
    JSON.stringify([
      1,
      "zatca",
      "simulation",
      context.installation,
      context.version,
      context.field,
    ]),
  );
}
function key(keyring: Keyring, id: string) {
  const value = keyring.keys.get(id);
  if (!value || value.length !== 32)
    throw Error("ZATCA identity vault unavailable");
  return value;
}
export function sealZatcaIdentityField(
  value: string,
  context: FiscalIdentityContext,
  keyring: Keyring,
): SealedCredential {
  const associated = aad(context, keyring);
  if (typeof value !== "string" || !value || Buffer.byteLength(value) > 24000)
    throw Error("ZATCA identity vault unavailable");
  const nonce = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(keyring, keyring.active), nonce);
  cipher.setAAD(associated);
  const ciphertext = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  return {
    schema: 1,
    key_id: keyring.active,
    nonce: nonce.toString("base64url"),
    tag: cipher.getAuthTag().toString("base64url"),
    ciphertext: ciphertext.toString("base64url"),
  };
}
export function openZatcaIdentityField(
  envelope: SealedCredential,
  context: FiscalIdentityContext,
  keyring: Keyring,
) {
  try {
    const associated = aad(context, keyring);
    if (
      !envelope ||
      Object.getPrototypeOf(envelope) !== Object.prototype ||
      Object.keys(envelope).sort().join() !==
        "ciphertext,key_id,nonce,schema,tag" ||
      envelope.schema !== 1 ||
      typeof envelope.key_id !== "string" ||
      !/^[A-Za-z0-9_-]{1,100}$/.test(envelope.key_id) ||
      typeof envelope.nonce !== "string" ||
      !/^[A-Za-z0-9_-]{16}$/.test(envelope.nonce) ||
      typeof envelope.tag !== "string" ||
      !/^[A-Za-z0-9_-]{22}$/.test(envelope.tag) ||
      typeof envelope.ciphertext !== "string" ||
      !/^[A-Za-z0-9_-]{1,32000}$/.test(envelope.ciphertext)
    )
      throw Error();
    for (const field of [envelope.nonce, envelope.tag, envelope.ciphertext])
      if (Buffer.from(field, "base64url").toString("base64url") !== field)
        throw Error();
    const decipher = createDecipheriv(
      "aes-256-gcm",
      key(keyring, envelope.key_id),
      Buffer.from(envelope.nonce, "base64url"),
    );
    decipher.setAAD(associated);
    decipher.setAuthTag(Buffer.from(envelope.tag, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(envelope.ciphertext, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw Error("ZATCA identity vault unavailable");
  }
}
/** Internal bundle: encrypted key plus public CSR. No raw private key in serializable result. */
export async function createSealedZatcaSimulationIdentity(
  raw: unknown,
  context: Omit<FiscalIdentityContext, "field">,
  keyring: Keyring,
) {
  // Validate installation/version before generating any key material.
  const full = { ...context, field: "private_key" as const };
  aad(full, keyring);
  const generated = await createZatcaSimulationIdentity(raw);
  const pem = generated.private_key
    .export({ type: "pkcs8", format: "pem" })
    .toString();
  return {
    environment: generated.environment,
    identity: generated.identity,
    version: context.version,
    installation: context.installation,
    csr_pem: generated.csr_pem,
    csr_base64: generated.csr_base64,
    public_key_spki: generated.public_key_spki,
    sealed_private_key: sealZatcaIdentityField(pem, full, keyring),
  };
}
export function openZatcaSimulationPrivateKey(
  envelope: SealedCredential,
  context: Omit<FiscalIdentityContext, "field">,
  keyring: Keyring,
): KeyObject {
  try {
    const privateKey = createPrivateKey(
      openZatcaIdentityField(
        envelope,
        { ...context, field: "private_key" },
        keyring,
      ),
    );
    if (
      privateKey.asymmetricKeyType !== "ec" ||
      privateKey.asymmetricKeyDetails?.namedCurve !== "secp256k1"
    )
      throw Error();
    return privateKey;
  } catch {
    throw Error("ZATCA identity vault unavailable");
  }
}
