/** Internal standards-based signed preparation. Not ZATCA acceptance or issuance. */
import {
  createHash,
  sign,
  verify,
  X509Certificate,
  type KeyObject,
} from "node:crypto";
import {
  saudiUnsignedDocument,
  buildSaudiUnsignedPreparation,
} from "./saudi-unsigned-document";
import { checkZatcaSimulationCertificate } from "./zatca-simulation-identity";
const namespaces = {
  i: "urn:oasis:names:specification:ubl:schema:xsd:Invoice-2",
  ext: "urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2",
  cac: "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2",
  cbc: "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2",
  ds: "http://www.w3.org/2000/09/xmldsig#",
  xades: "http://uri.etsi.org/01903/v1.3.2#",
};
const c14n = "http://www.w3.org/2006/12/xml-c14n11";
const sha256 = "http://www.w3.org/2001/04/xmlenc#sha256";
const algorithm = "http://www.w3.org/2001/04/xmldsig-more#ecdsa-sha256";
const digest = (value: string | Buffer) =>
  createHash("sha256").update(value).digest("base64");
const escape = (v: string) =>
  v
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

/** Namespace-aware exclusion transforms + C14N 1.1, without whitespace rewriting. */
export async function saudiCanonicalXml(
  xml: string,
  part: "invoice" | "signed_info" | "signed_properties" = "invoice",
) {
  if (
    typeof xml !== "string" ||
    !xml ||
    Buffer.byteLength(xml) > 1024 * 1024 ||
    /<!DOCTYPE|<!ENTITY/i.test(xml) ||
    /<\?(?!xml\s)/i.test(xml) ||
    !["invoice", "signed_info", "signed_properties"].includes(part)
  )
    throw Error("Invalid Saudi XML canonicalization input");
  const { XmlDocument, XmlC14NMode, ParseOption } =
    await import("libxml2-wasm");
  let doc: ReturnType<typeof XmlDocument.fromString> | undefined;
  try {
    doc = XmlDocument.fromString(xml, {
      option: ParseOption.XML_PARSE_NO_XXE | ParseOption.XML_PARSE_NONET,
    });
    if (
      doc.dtd ||
      doc.warnings.length ||
      doc.root.namespaceUri !== namespaces.i ||
      doc.find("/i:Invoice", namespaces).length !== 1 ||
      doc.find("//i:Invoice", namespaces).length !== 1
    )
      throw Error();
    if (part === "invoice") {
      // Reverse document order: descendants are freed before any selected ancestor.
      const excluded = doc.find(
        "//ext:UBLExtensions | //cac:Signature | //cac:AdditionalDocumentReference[cbc:ID='QR']",
        namespaces,
      );
      for (const node of excluded.reverse()) node.remove();
      return doc.canonicalizeToString({
        mode: XmlC14NMode.XML_C14N_1_1,
        withComments: false,
      });
    }
    const path =
      part === "signed_info"
        ? "/i:Invoice/ext:UBLExtensions/ext:UBLExtension/ext:ExtensionContent//ds:Signature[@Id='signature']/ds:SignedInfo"
        : "/i:Invoice/ext:UBLExtensions/ext:UBLExtension/ext:ExtensionContent//ds:Signature[@Id='signature']/ds:Object/xades:QualifyingProperties/xades:SignedProperties[@Id='xadesSignedProperties']";
    const nodes = doc.find(path, namespaces);
    if (nodes.length !== 1) throw Error();
    return nodes[0].canonicalizeToString({
      mode: XmlC14NMode.XML_C14N_1_1,
      withComments: false,
    });
  } catch {
    throw Error("Saudi XML canonicalization failed");
  } finally {
    doc?.dispose();
  }
}
export async function saudiInvoiceHash(xml: string) {
  return digest(await saudiCanonicalXml(xml));
}

async function issuerName(certificate: X509Certificate) {
  const [{ AsnConvert }, { Certificate }] = await Promise.all([
    import("@peculiar/asn1-schema"),
    import("@peculiar/asn1-x509"),
  ]);
  const parsed = AsnConvert.parse(certificate.raw, Certificate);
  const names: Record<string, string> = {
    "2.5.4.3": "CN",
    "2.5.4.6": "C",
    "2.5.4.7": "L",
    "2.5.4.8": "ST",
    "2.5.4.10": "O",
    "2.5.4.11": "OU",
    "0.9.2342.19200300.100.1.25": "DC",
    "0.9.2342.19200300.100.1.1": "UID",
  };
  const rfc4514 = (v: string) =>
    v
      .replace(/[\x00-\x1f\x7f,+"\\<>;=]/g, (character) =>
        character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127
          ? "\\" + character.charCodeAt(0).toString(16).padStart(2, "0")
          : "\\" + character,
      )
      .replace(/^ |^#| $/g, "\\$&");
  return [...parsed.tbsCertificate.issuer]
    .reverse()
    .map((rdn) =>
      [...rdn]
        .map((a) => {
          // Unknown ASN.1 value kinds need explicit support; never guess a DN encoding.
          if (a.value.anyValue)
            throw Error("Unsupported certificate issuer encoding");
          return `${names[a.type] || a.type}=${rfc4514(a.value.toString())}`;
        })
        .join("+"),
    )
    .join(",");
}

/** Generates a verifiable XMLDSig/XAdES preparation using the standard raw r||s
 * XMLDSig ECDSA encoding. Saudi SDK/authority interoperability is NOT asserted.
 * Does not allocate ICV/PIH, issue, persist, build a Phase 2 QR, or submit.
 */
export async function signSaudiSimulationPreparation(
  raw: unknown,
  privateKey: KeyObject,
  certificateToken: string,
  signingTime: string,
) {
  const d = saudiUnsignedDocument(raw);
  if (
    typeof signingTime !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(signingTime) ||
    !Number.isFinite(Date.parse(signingTime)) ||
    new Date(signingTime).toISOString() !== signingTime.replace("Z", ".000Z")
  )
    throw Error("Invalid Saudi signing time");
  const binding = checkZatcaSimulationCertificate(certificateToken, privateKey);
  if (
    Date.parse(signingTime) < Date.parse(binding.valid_from) ||
    Date.parse(signingTime) >= Date.parse(binding.valid_to)
  )
    throw Error("Saudi signing time outside certificate validity");
  const certificate = new X509Certificate(
    Buffer.from(certificateToken, "base64"),
  );
  const issuer = await issuerName(certificate);
  const properties = `<xades:SignedProperties Id="xadesSignedProperties"><xades:SignedSignatureProperties><xades:SigningTime>${signingTime}</xades:SigningTime><xades:SigningCertificate><xades:Cert><xades:CertDigest><ds:DigestMethod Algorithm="${sha256}"/><ds:DigestValue>${digest(certificate.raw)}</ds:DigestValue></xades:CertDigest><xades:IssuerSerial><ds:X509IssuerName>${escape(issuer)}</ds:X509IssuerName><ds:X509SerialNumber>${BigInt("0x" + certificate.serialNumber)}</ds:X509SerialNumber></xades:IssuerSerial></xades:Cert></xades:SigningCertificate></xades:SignedSignatureProperties></xades:SignedProperties>`;
  const transforms = [
    "not(ancestor-or-self::ext:UBLExtensions)",
    "not(ancestor-or-self::cac:Signature)",
    "not(ancestor-or-self::cac:AdditionalDocumentReference[cbc:ID='QR'])",
  ]
    .map(
      (xpath) =>
        `<ds:Transform Algorithm="http://www.w3.org/TR/1999/REC-xpath-19991116"><ds:XPath>${xpath}</ds:XPath></ds:Transform>`,
    )
    .join("");
  const extension = `<ext:UBLExtensions><ext:UBLExtension><ext:ExtensionURI>urn:oasis:names:specification:ubl:dsig:enveloped:xades</ext:ExtensionURI><ext:ExtensionContent><sig:UBLDocumentSignatures xmlns:sig="urn:oasis:names:specification:ubl:schema:xsd:CommonSignatureComponents-2" xmlns:sac="urn:oasis:names:specification:ubl:schema:xsd:SignatureAggregateComponents-2" xmlns:sbc="urn:oasis:names:specification:ubl:schema:xsd:SignatureBasicComponents-2"><sac:SignatureInformation><cbc:ID>urn:oasis:names:specification:ubl:signature:1</cbc:ID><sbc:ReferencedSignatureID>urn:oasis:names:specification:ubl:signature:Invoice</sbc:ReferencedSignatureID><ds:Signature xmlns:ds="${namespaces.ds}" Id="signature"><ds:SignedInfo><ds:CanonicalizationMethod Algorithm="${c14n}"/><ds:SignatureMethod Algorithm="${algorithm}"/><ds:Reference Id="invoiceSignedData" URI=""><ds:Transforms>${transforms}<ds:Transform Algorithm="${c14n}"/></ds:Transforms><ds:DigestMethod Algorithm="${sha256}"/><ds:DigestValue>__INVOICE_DIGEST__</ds:DigestValue></ds:Reference><ds:Reference Type="http://uri.etsi.org/01903#SignedProperties" URI="#xadesSignedProperties"><ds:Transforms><ds:Transform Algorithm="${c14n}"/></ds:Transforms><ds:DigestMethod Algorithm="${sha256}"/><ds:DigestValue>__PROPERTIES_DIGEST__</ds:DigestValue></ds:Reference></ds:SignedInfo><ds:SignatureValue>__SIGNATURE_VALUE__</ds:SignatureValue><ds:KeyInfo><ds:X509Data><ds:X509Certificate>${certificate.raw.toString("base64")}</ds:X509Certificate></ds:X509Data></ds:KeyInfo><ds:Object><xades:QualifyingProperties xmlns:xades="${namespaces.xades}" Target="#signature">${properties}</xades:QualifyingProperties></ds:Object></ds:Signature></sac:SignatureInformation></sig:UBLDocumentSignatures></ext:ExtensionContent></ext:UBLExtension></ext:UBLExtensions>`;
  let xml = buildSaudiUnsignedPreparation(d).xml.replace(
    /<Invoice ([^>]+)>/,
    (_match, attributes: string) =>
      `<Invoice ${attributes} xmlns:ext="${namespaces.ext}">${extension}`,
  );
  xml = xml.replace(
    "<cac:AccountingSupplierParty>",
    "<cac:Signature><cbc:ID>urn:oasis:names:specification:ubl:signature:Invoice</cbc:ID><cbc:SignatureMethod>urn:oasis:names:specification:ubl:dsig:enveloped:xades</cbc:SignatureMethod></cac:Signature><cac:AccountingSupplierParty>",
  );
  const invoiceHash = await saudiInvoiceHash(xml);
  xml = xml.replace("__INVOICE_DIGEST__", invoiceHash);
  xml = xml.replace(
    "__PROPERTIES_DIGEST__",
    digest(await saudiCanonicalXml(xml, "signed_properties")),
  );
  const signedInfo = await saudiCanonicalXml(xml, "signed_info");
  const signature = sign("sha256", Buffer.from(signedInfo), {
    key: privateKey,
    dsaEncoding: "ieee-p1363",
  });
  if (
    signature.length !== 64 ||
    !verify(
      "sha256",
      Buffer.from(signedInfo),
      { key: certificate.publicKey, dsaEncoding: "ieee-p1363" },
      signature,
    )
  )
    throw Error("Saudi XML signature self-check failed");
  xml = xml.replace("__SIGNATURE_VALUE__", signature.toString("base64"));
  if ((await saudiInvoiceHash(xml)) !== invoiceHash)
    throw Error("Saudi signed preparation digest changed");
  return {
    purpose: "signed_saudi_simulation_preparation" as const,
    submission_ready: false as const,
    issuer_trust_verified: false as const,
    merchant_identity_verified: false as const,
    authority_interoperability_verified: false as const,
    xml,
    invoice_hash: invoiceHash,
    signature_encoding: "xmldsig_ieee_p1363" as const,
    qr_phase: "not_generated" as const,
  };
}
