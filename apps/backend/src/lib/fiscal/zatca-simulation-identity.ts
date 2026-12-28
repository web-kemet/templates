/** Simulation onboarding primitives only. No production enrollment or authority call. */
import {
  generateKeyPairSync,
  createPublicKey,
  sign,
  verify,
  KeyObject,
  X509Certificate,
} from "node:crypto";

export type ZatcaSimulationIdentity = {
  common_name: string;
  organization: string;
  organizational_unit: string;
  serial_number: string;
  vat_number: string;
  invoice_type: "1000" | "0100" | "1100";
  registered_address: string;
  business_category: string;
};
const fields = [
  "common_name",
  "organization",
  "organizational_unit",
  "serial_number",
  "vat_number",
  "invoice_type",
  "registered_address",
  "business_category",
].sort();
function fail(): never {
  throw Error("Invalid ZATCA simulation identity");
}
export function zatcaSimulationIdentity(raw: unknown): ZatcaSimulationIdentity {
  if (
    !raw ||
    typeof raw !== "object" ||
    Array.isArray(raw) ||
    Object.getPrototypeOf(raw) !== Object.prototype ||
    Object.keys(raw).sort().join() !== fields.join()
  )
    return fail();
  const d = raw as Record<string, unknown>;
  for (const field of fields) {
    const value = d[field];
    if (
      typeof value !== "string" ||
      !value ||
      value !== value.trim() ||
      Buffer.byteLength(value, "utf8") >
        (field === "registered_address" ? 500 : 200) ||
      /[\x00-\x1f\x7f\uFFFE\uFFFF\uD800-\uDFFF]/u.test(value)
    )
      return fail();
  }
  if (
    !/^3[0-9]{13}3$/.test(d.vat_number as string) ||
    !["1000", "0100", "1100"].includes(d.invoice_type as string) ||
    !/^1-[A-Za-z0-9_.-]{1,40}\|2-[A-Za-z0-9_.-]{1,40}\|3-[A-Za-z0-9_.-]{1,80}$/.test(
      d.serial_number as string,
    )
  )
    return fail();
  // Group VAT registrations need a ten-digit branch identifier, not guessed text.
  if (
    (d.vat_number as string)[10] === "1" &&
    !/^[0-9]{10}$/.test(d.organizational_unit as string)
  )
    return fail();
  return Object.fromEntries(
    fields.map((field) => [field, d[field]]),
  ) as ZatcaSimulationIdentity;
}
function validateKey(key: KeyObject) {
  if (
    !(key instanceof KeyObject) ||
    key.type !== "private" ||
    key.asymmetricKeyType !== "ec" ||
    key.asymmetricKeyDetails?.namedCurve !== "secp256k1"
  )
    throw Error("ZATCA simulation signing key unavailable");
}
/** Caller must seal the private key before persistence. This function never writes files. */
export async function createZatcaSimulationIdentity(raw: unknown) {
  const identity = zatcaSimulationIdentity(raw);
  const { privateKey } = generateKeyPairSync("ec", { namedCurve: "secp256k1" });
  const csr = await createZatcaSimulationCsr(identity, privateKey);
  return {
    environment: "simulation" as const,
    identity,
    private_key: privateKey,
    ...csr,
  };
}
/** Rebuild CSR from a pinned existing key; never silently rotates that key. */
export async function createZatcaSimulationCsr(
  raw: unknown,
  privateKey: KeyObject,
) {
  return createZatcaCsr(raw, privateKey, "PREZATCA-Code-Signing");
}
/** Shared CSR encoding; production template cannot be selected through simulation onboarding. */
export async function createZatcaProductionCsr(
  raw: unknown,
  privateKey: KeyObject,
) {
  return createZatcaCsr(raw, privateKey, "ZATCA-Code-Signing");
}
async function createZatcaCsr(
  raw: unknown,
  privateKey: KeyObject,
  templateName: "PREZATCA-Code-Signing" | "ZATCA-Code-Signing",
) {
  const d = zatcaSimulationIdentity(raw);
  validateKey(privateKey);
  const [
    { AsnConvert, OctetString },
    { CertificationRequest, CertificationRequestInfo, Attributes },
    {
      AlgorithmIdentifier,
      Attribute,
      AttributeTypeAndValue,
      AttributeValue,
      Name,
      RelativeDistinguishedName,
      SubjectPublicKeyInfo,
      Extensions,
      Extension,
      GeneralNames,
      GeneralName,
    },
    { PrintableString },
  ] = await Promise.all([
    import("@peculiar/asn1-schema"),
    import("@peculiar/asn1-csr"),
    import("@peculiar/asn1-x509"),
    import("asn1js"),
  ]);
  function name(entries: [string, string][]) {
    return new Name(
      entries.map(
        ([type, value]) =>
          new RelativeDistinguishedName([
            new AttributeTypeAndValue({
              type,
              value: new AttributeValue(
                type === "2.5.4.6"
                  ? { printableString: value }
                  : { utf8String: value },
              ),
            }),
          ]),
      ),
    );
  }

  const publicKey = createPublicKey(privateKey);
  const template = new PrintableString({
    value: templateName,
  }).toBER(false);
  const alternatives = new GeneralNames([
    new GeneralName({
      directoryName: name([
        ["2.5.4.4", d.serial_number],
        ["0.9.2342.19200300.100.1.1", d.vat_number],
        ["2.5.4.12", d.invoice_type],
        ["2.5.4.26", d.registered_address],
        ["2.5.4.15", d.business_category],
      ]),
    }),
  ]);
  const extensions = new Extensions([
    new Extension({
      extnID: "1.3.6.1.4.1.311.20.2",
      extnValue: new OctetString(template),
    }),
    new Extension({
      extnID: "2.5.29.17",
      extnValue: new OctetString(AsnConvert.serialize(alternatives)),
    }),
  ]);
  const info = new CertificationRequestInfo({
    version: 0,
    subject: name([
      ["2.5.4.6", "SA"],
      ["2.5.4.10", d.organization],
      ["2.5.4.11", d.organizational_unit],
      ["2.5.4.3", d.common_name],
    ]),
    subjectPKInfo: AsnConvert.parse(
      publicKey.export({ type: "spki", format: "der" }),
      SubjectPublicKeyInfo,
    ),
    attributes: new Attributes([
      new Attribute({
        type: "1.2.840.113549.1.9.14",
        values: [AsnConvert.serialize(extensions)],
      }),
    ]),
  });
  const infoBytes = Buffer.from(AsnConvert.serialize(info));
  const signature = sign("sha256", infoBytes, {
    key: privateKey,
    dsaEncoding: "der",
  });
  if (!verify("sha256", infoBytes, publicKey, signature))
    throw Error("ZATCA simulation CSR self-check failed");
  const der = Buffer.from(
    AsnConvert.serialize(
      new CertificationRequest({
        certificationRequestInfo: info,
        signatureAlgorithm: new AlgorithmIdentifier({
          algorithm: "1.2.840.10045.4.3.2",
        }),
        signature: Uint8Array.from(signature).buffer,
      }),
    ),
  );
  const csrPem =
    "-----BEGIN CERTIFICATE REQUEST-----\n" +
    der
      .toString("base64")
      .match(/.{1,64}/g)!
      .join("\n") +
    "\n-----END CERTIFICATE REQUEST-----\n";
  return {
    csr_pem: csrPem,
    csr_base64: Buffer.from(csrPem).toString("base64"),
    public_key_spki: publicKey
      .export({ type: "spki", format: "der" })
      .toString("base64"),
  };
}
/** Local key/time/algorithm binding only; does NOT establish issuer trust or VAT identity. */
export function checkZatcaSimulationCertificate(
  token: unknown,
  key: KeyObject,
  now = Date.now(),
) {
  validateKey(key);
  try {
    if (
      typeof token !== "string" ||
      token.length > 24000 ||
      token.length % 4 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(token) ||
      !Number.isFinite(now)
    )
      throw Error();
    const bytes = Buffer.from(token, "base64");
    if (bytes.toString("base64") !== token) throw Error();
    const certificate = new X509Certificate(bytes);
    if (
      !certificate.raw.equals(bytes) ||
      certificate.ca ||
      !certificate.checkPrivateKey(key) ||
      certificate.publicKey.asymmetricKeyType !== "ec" ||
      certificate.publicKey.asymmetricKeyDetails?.namedCurve !== "secp256k1" ||
      Date.parse(certificate.validFrom) > now ||
      Date.parse(certificate.validTo) <= now
    )
      throw Error();
    return {
      fingerprint_sha256: certificate.fingerprint256,
      valid_from: new Date(certificate.validFrom).toISOString(),
      valid_to: new Date(certificate.validTo).toISOString(),
      issuer_trust_verified: false as const,
      merchant_identity_verified: false as const,
    };
  } catch {
    throw Error("ZATCA simulation certificate binding failed");
  }
}
