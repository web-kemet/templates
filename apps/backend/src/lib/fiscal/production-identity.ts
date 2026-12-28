import {
  createCipheriv,
  createDecipheriv,
  createPrivateKey,
  generateKeyPairSync,
  randomBytes,
  X509Certificate,
  type KeyObject,
} from "node:crypto";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  vaultConfiguration,
  type SealedCredential,
} from "../payment-connection/vault";
import {
  createZatcaProductionCsr,
  zatcaSimulationIdentity,
  type ZatcaSimulationIdentity,
} from "./zatca-simulation-identity";
import { saudiFiscalParty } from "./saudi-unsigned-document";
export type ProductionKeyring = ReturnType<typeof vaultConfiguration>;
type Context = {
  installation: string;
  version: string;
  field: "key" | "token" | "secret";
};
function aad(c: Context, k: ProductionKeyring) {
  if (
    c.installation !== k.installation ||
    !/^zpc_[a-f0-9]{32}$/.test(c.version) ||
    !["key", "token", "secret"].includes(c.field)
  )
    throw Error("Production vault unavailable");
  return Buffer.from(
    JSON.stringify([1, "zatca-production", c.installation, c.version, c.field]),
  );
}
export function sealProductionField(
  value: string,
  c: Context,
  k: ProductionKeyring,
): SealedCredential {
  const a = aad(c, k),
    key = k.keys.get(k.active);
  if (
    !key ||
    key.length !== 32 ||
    typeof value !== "string" ||
    !value ||
    Buffer.byteLength(value) > 24000
  )
    throw Error("Production vault unavailable");
  const nonce = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key, nonce);
  cipher.setAAD(a);
  return {
    schema: 1,
    key_id: k.active,
    nonce: nonce.toString("base64url"),
    ...(() => {
      const bytes = Buffer.concat([
        cipher.update(value, "utf8"),
        cipher.final(),
      ]);
      return {
        tag: cipher.getAuthTag().toString("base64url"),
        ciphertext: bytes.toString("base64url"),
      };
    })(),
  };
}
export function openProductionField(
  e: SealedCredential,
  c: Context,
  k: ProductionKeyring,
) {
  try {
    const a = aad(c, k),
      key = k.keys.get(e.key_id);
    if (
      !key ||
      key.length !== 32 ||
      e.schema !== 1 ||
      Object.keys(e).sort().join() !== "ciphertext,key_id,nonce,schema,tag" ||
      !/^[A-Za-z0-9_-]{16}$/.test(e.nonce) ||
      !/^[A-Za-z0-9_-]{22}$/.test(e.tag) ||
      !/^[A-Za-z0-9_-]{1,32000}$/.test(e.ciphertext)
    )
      throw Error();
    for (const v of [e.nonce, e.tag, e.ciphertext])
      if (Buffer.from(v, "base64url").toString("base64url") !== v)
        throw Error();
    const d = createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(e.nonce, "base64url"),
    );
    d.setAAD(a);
    d.setAuthTag(Buffer.from(e.tag, "base64url"));
    return Buffer.concat([
      d.update(Buffer.from(e.ciphertext, "base64url")),
      d.final(),
    ]).toString("utf8");
  } catch {
    throw Error("Production vault unavailable");
  }
}
export function productionPrivateKey(
  e: SealedCredential,
  c: Omit<Context, "field">,
  k: ProductionKeyring,
) {
  const key = createPrivateKey(
    openProductionField(e, { ...c, field: "key" }, k),
  );
  if (
    key.asymmetricKeyType !== "ec" ||
    key.asymmetricKeyDetails?.namedCurve !== "secp256k1"
  )
    throw Error("Production signing key unavailable");
  return key;
}
export async function generateProductionIdentity(
  raw: unknown,
  sellerRaw: unknown,
  installation: string,
  k: ProductionKeyring,
  requestedVersion?: string,
) {
  const identity = zatcaSimulationIdentity(raw),
    seller = saudiFiscalParty(sellerRaw);
  if (!seller.address.additional_number)
    throw Error("Saudi seller address additional number required");
  if (
    identity.vat_number !== seller.vat_number ||
    identity.organization !== seller.name ||
    installation !== k.installation
  )
    throw Error("Seller and signing identity differ");
  const version = requestedVersion ?? "zpc_" + randomBytes(16).toString("hex");
  if (!/^zpc_[a-f0-9]{32}$/.test(version))
    throw Error("Invalid production version");
  const { privateKey } = generateKeyPairSync("ec", { namedCurve: "secp256k1" });
  const csr = await createZatcaProductionCsr(identity, privateKey);
  return {
    version,
    installation_id: installation,
    identity,
    seller,
    csr: csr.csr_pem,
    sealed_key: sealProductionField(
      privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
      { installation, version, field: "key" },
      k,
    ),
  };
}
export function productionTrustAnchors(
  env: NodeJS.ProcessEnv = process.env,
): string[] {
  let values: unknown;
  try {
    values = JSON.parse(env.SAUDI_PRODUCTION_TRUSTED_ROOT_SHA256 ?? "[]");
  } catch {
    throw Error("Approved production trust anchors required");
  }
  if (
    !Array.isArray(values) ||
    !values.length ||
    values.length > 5 ||
    values.some((v) => typeof v !== "string" || !/^[A-F0-9]{64}$/.test(v))
  )
    throw Error("Approved production trust anchors required");
  return values;
}
/** Strict PKIX verification by OpenSSL; only PUBLIC certificates are written to private temporary files.
 * Roots are operator-pinned ZATCA production roots, never supplied as trust by a merchant command.
 */
export async function validateProductionCertificate(
  token: string,
  chain: unknown,
  key: KeyObject,
  identity: ZatcaSimulationIdentity,
  roots: string[],
  now = Date.now(),
) {
  if (
    typeof token !== "string" ||
    token.length > 24000 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(token) ||
    Buffer.from(token, "base64").toString("base64") !== token ||
    !Array.isArray(chain) ||
    chain.length < 1 ||
    chain.length > 5 ||
    chain.some((v) => typeof v !== "string" || v.length > 16000) ||
    !Number.isFinite(now)
  )
    throw Error("Invalid production certificate chain");
  const leaf = new X509Certificate(Buffer.from(token, "base64")),
    certs = chain.map((c) => new X509Certificate(c));
  if (
    !leaf.raw.equals(Buffer.from(token, "base64")) ||
    leaf.ca ||
    !leaf.checkPrivateKey(key) ||
    leaf.publicKey.asymmetricKeyType !== "ec" ||
    leaf.publicKey.asymmetricKeyDetails?.namedCurve !== "secp256k1"
  )
    throw Error("Production key binding failed");
  const root = certs.at(-1)!;
  if (
    !roots.includes(root.fingerprint256.replace(/:/g, "")) ||
    !root.ca ||
    !root.verify(root.publicKey)
  )
    throw Error("Unapproved production certificate issuer");
  for (const cert of [leaf, ...certs])
    if (Date.parse(cert.validFrom) > now || Date.parse(cert.validTo) <= now)
      throw Error("Production certificate expired or not yet valid");
  // Bind subject/SAN directoryName to the pinned CSR. Do not infer VAT from free-form text.
  const [{ AsnConvert }, { Certificate, GeneralNames }] = await Promise.all([
    import("@peculiar/asn1-schema"),
    import("@peculiar/asn1-x509"),
  ]);
  const parsed = AsnConvert.parse(leaf.raw, Certificate);
  if (
    parsed.signatureValue.byteLength > 255 ||
    parsed.signatureAlgorithm.algorithm !== "1.2.840.10045.4.3.2"
  )
    throw Error(
      "Production certificate must support the ZATCA ECDSA QR profile",
    );
  const template = parsed.tbsCertificate.extensions?.find(
    (e) => e.extnID === "1.3.6.1.4.1.311.20.2",
  );
  if (!template) throw Error("Production signing certificate template missing");
  const { fromBER } = await import("asn1js");
  const decoded = fromBER(template.extnValue.buffer);
  if (
    decoded.offset === -1 ||
    !("valueBlock" in decoded.result) ||
    (decoded.result.valueBlock as unknown as { value?: string }).value !==
      "ZATCA-Code-Signing"
  )
    throw Error(
      "Simulation/compliance certificate cannot activate production issuance",
    );
  const names = [parsed.tbsCertificate.subject];
  for (const ext of parsed.tbsCertificate.extensions ?? [])
    if (ext.extnID === "2.5.29.17")
      for (const name of AsnConvert.parse(ext.extnValue, GeneralNames))
        if (name.directoryName) names.push(name.directoryName);
  const attrs = new Map<string, string[]>();
  for (const name of names)
    for (const rdn of name)
      for (const a of rdn) {
        const list = attrs.get(a.type) ?? [];
        list.push(a.value.toString());
        attrs.set(a.type, list);
      }
  for (const [oid, value] of [
    ["2.5.4.10", identity.organization],
    ["0.9.2342.19200300.100.1.1", identity.vat_number],
    ["2.5.4.4", identity.serial_number],
    ["2.5.4.12", identity.invoice_type],
  ])
    if (!(attrs.get(oid) ?? []).includes(value))
      throw Error(
        "Production certificate does not match merchant EGS identity",
      );
  const dir = await mkdtemp(join(tmpdir(), "saudi-public-chain-"));
  try {
    await writeFile(join(dir, "root.pem"), root.toString(), { mode: 0o600 });
    await writeFile(join(dir, "leaf.pem"), leaf.toString(), { mode: 0o600 });
    const args = [
      "verify",
      "-x509_strict",
      "-purpose",
      "any",
      "-attime",
      String(Math.floor(now / 1000)),
      "-CAfile",
      join(dir, "root.pem"),
    ];
    if (certs.length > 1) {
      await writeFile(
        join(dir, "intermediate.pem"),
        certs
          .slice(0, -1)
          .map((c) => c.toString())
          .join("\n"),
        { mode: 0o600 },
      );
      args.push("-untrusted", join(dir, "intermediate.pem"));
    }
    args.push(join(dir, "leaf.pem"));
    await promisify(execFile)("openssl", args, {
      timeout: 5000,
      maxBuffer: 16384,
      env: { PATH: process.env.PATH },
    });
  } catch {
    throw Error("Production certificate path validation failed");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  return {
    certificate: leaf,
    fingerprint: leaf.fingerprint256,
    valid_to: new Date(leaf.validTo).toISOString(),
  };
}
