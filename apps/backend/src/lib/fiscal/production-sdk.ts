/** Production stamp generation/validation is delegated to a checksum-pinned official
 * ZATCA SDK distribution, NOT the simulation XMLDSig preview implementation.
 * Vendor SDK/JRE are installation dependencies, never downloaded or executed from merchant input.
 */
import {
  createHash,
  createPublicKey,
  X509Certificate,
  verify,
  type KeyObject,
} from "node:crypto";
import {
  mkdtemp,
  writeFile,
  readFile,
  rm,
  statfs,
  stat,
} from "node:fs/promises";
import { isAbsolute, join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  buildSaudiUnsignedPreparation,
  saudiMinorDecimal,
  saudiUnsignedDocument,
} from "./saudi-unsigned-document";
import { saudiInvoiceHash } from "./saudi-xml-signature";
export function productionSdkConfiguration(
  env: NodeJS.ProcessEnv = process.env,
) {
  const home = env.SAUDI_ZATCA_SDK_HOME ?? "",
    version = env.SAUDI_ZATCA_SDK_VERSION ?? "",
    sha256 = env.SAUDI_ZATCA_SDK_SHA256 ?? "",
    java = env.SAUDI_ZATCA_JAVA ?? "/opt/java/openjdk/bin/java",
    temporary = env.SAUDI_PRODUCTION_SIGNING_TMPDIR ?? "/dev/shm";
  if (
    !isAbsolute(home) ||
    !isAbsolute(java) ||
    !isAbsolute(temporary) ||
    !/^[-A-Za-z0-9.]{1,60}$/.test(version) ||
    !/^[a-f0-9]{64}$/.test(sha256)
  )
    throw Error("Pinned official production SDK configuration required");
  return {
    home,
    version,
    sha256,
    java,
    temporary,
    jar: join(home, "Apps", `zatca-einvoicing-sdk-${version}.jar`),
  };
}
export async function signWithProductionSdk(
  raw: unknown,
  key: KeyObject,
  token: string,
  env: NodeJS.ProcessEnv = process.env,
) {
  const document = saudiUnsignedDocument(raw),
    cfg = productionSdkConfiguration(env);
  const jar = await readFile(cfg.jar);
  if (
    jar.length > 100 * 1024 * 1024 ||
    createHash("sha256").update(jar).digest("hex") !== cfg.sha256
  )
    throw Error("Production SDK integrity check failed");
  // Ephemeral plaintext signing material is allowed only on memory-backed tmpfs.
  if ((await statfs(cfg.temporary)).type !== 0x01021994)
    throw Error(
      "Production signing requires a memory-backed temporary filesystem",
    );
  const dir = await mkdtemp(join(cfg.temporary, "saudi-production-sign-"));
  try {
    const resources = {
      xsdPath: join(
        cfg.home,
        "Data/Schemas/xsds/UBL2.1/xsd/maindoc/UBL-Invoice-2.1.xsd",
      ),
      enSchematron: join(
        cfg.home,
        "Data/Rules/schematrons/CEN-EN16931-UBL.xsl",
      ),
      zatcaSchematron: join(
        cfg.home,
        "Data/Rules/schematrons/20210819_ZATCA_E-invoice_Validation_Rules.xsl",
      ),
      certPath: join(dir, "certificate.txt"),
      privateKeyPath: join(dir, "key.txt"),
      pihPath: join(dir, "pih.txt"),
      inputPath: dir,
      outputPath: dir,
      usagePathFile: join(cfg.home, "Configuration/usage.txt"),
      certPassword: "unused",
    };
    for (const f of [
      resources.xsdPath,
      resources.enSchematron,
      resources.zatcaSchematron,
      resources.usagePathFile,
    ])
      if (!(await stat(f)).isFile())
        throw Error("Production SDK resources unavailable");
    await writeFile(join(dir, "config.json"), JSON.stringify(resources), {
      mode: 0o600,
    });
    await writeFile(resources.certPath, token, { mode: 0o600 });
    // The SDK expects a base64 SEC1 key body, not a PEM wrapper or password argument.
    await writeFile(
      resources.privateKeyPath,
      key.export({ type: "sec1", format: "der" }).toString("base64"),
      { mode: 0o600 },
    );
    await writeFile(resources.pihPath, document.previous_invoice_hash, {
      mode: 0o600,
    });
    const input = join(dir, "input.xml"),
      output = join(dir, "signed.xml");
    await writeFile(
      input,
      buildSaudiUnsignedPreparation(document)
        .xml.replace(
          "<cac:AccountingSupplierParty>",
          '<cac:AdditionalDocumentReference><cbc:ID>QR</cbc:ID><cac:Attachment><cbc:EmbeddedDocumentBinaryObject mimeCode="text/plain">AA==</cbc:EmbeddedDocumentBinaryObject></cac:Attachment></cac:AdditionalDocumentReference><cac:Signature><cbc:ID>urn:oasis:names:specification:ubl:signature:Invoice</cbc:ID><cbc:SignatureMethod>urn:oasis:names:specification:ubl:dsig:enveloped:xades</cbc:SignatureMethod></cac:Signature><cac:AccountingSupplierParty>',
        )
        .replace(
          "<cbc:IssueTime>" + document.issued_at.slice(11) + "</cbc:IssueTime>",
          "<cbc:IssueTime>" +
            document.issued_at.slice(11, 19) +
            "</cbc:IssueTime>",
        )
        .replace(
          "<Invoice ",
          '<Invoice xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2" ',
        ),
      { mode: 0o600 },
    );
    const run = (args: string[]) =>
      promisify(execFile)(
        cfg.java,
        [
          "-Xmx256m",
          "-Dfile.encoding=UTF-8",
          "-Dsun.jnu.encoding=UTF-8",
          "-Duser.timezone=UTC",
          "-jar",
          cfg.jar,
          ...args,
        ],
        {
          cwd: dir,
          env: {
            PATH: process.env.PATH,
            LANG: "C.UTF-8",
            LC_ALL: "C.UTF-8",
            HOME: dir,
            SDK_CONFIG: join(dir, "config.json"),
          },
          timeout: 20000,
          maxBuffer: 1048576,
        },
      );
    const signed = await run([
      "-sign",
      "-invoice",
      input,
      "-signedInvoice",
      output,
    ]);
    if (
      !/invoice has been signed successfully/i.test(signed.stdout) ||
      /failed to sign invoice/i.test(signed.stdout + signed.stderr)
    )
      throw Error("Production signing failed");
    const size = (await stat(output)).size;
    if (size < 1 || size > 1048576) throw Error("Invalid signed document size");
    const xml = await readFile(output, "utf8");
    // SDKs may exit zero on validation failures. Require the explicit global success result.
    const validation = await run(["-validate", "-invoice", output]);
    if (
      !/GLOBAL VALIDATION RESULT\s*=\s*PASSED/.test(validation.stdout) ||
      /GLOBAL VALIDATION RESULT\s*=\s*FAILED/.test(
        validation.stdout + validation.stderr,
      )
    )
      throw Error("Production SDK validation failed");
    const parsed = await inspectSdkInvoice(xml, document, key, token);
    return { xml, ...parsed };
  } catch {
    throw Error(
      "Production SDK signing or validation failed; no invoice reserved",
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
/** Independent binding checks: a vendor process cannot change the reserved accounting,
 * chain or identity and still produce a downloadable document.
 */
export async function inspectSdkInvoice(
  xml: string,
  d: ReturnType<typeof saudiUnsignedDocument>,
  key: KeyObject,
  token: string,
) {
  const { XmlDocument, ParseOption } = await import("libxml2-wasm");
  if (Buffer.byteLength(xml) > 1048576 || /<!DOCTYPE|<!ENTITY/i.test(xml))
    throw Error("Invalid SDK document");
  const doc = XmlDocument.fromString(xml, {
    option: ParseOption.XML_PARSE_NO_XXE | ParseOption.XML_PARSE_NONET,
  });
  try {
    const ns = {
      i: "urn:oasis:names:specification:ubl:schema:xsd:Invoice-2",
      cbc: "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2",
      cac: "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2",
      ds: "http://www.w3.org/2000/09/xmldsig#",
    };
    const value = (path: string) => {
      const n = doc.find(path, ns);
      if (n.length !== 1 || n[0].content === null)
        throw Error("Invalid SDK field");
      return n[0].content!;
    };
    const base = "/i:Invoice";
    const expected: [string, string][] = [
      ["/cbc:ID", d.id],
      ["/cbc:UUID", d.uuid],
      ["/cbc:IssueDate", d.issued_at.slice(0, 10)],
      ["/cbc:IssueTime", d.issued_at.slice(11, 19)],
      ["/cbc:DocumentCurrencyCode", "SAR"],
      [
        "/cac:AdditionalDocumentReference[cbc:ID='ICV']/cbc:UUID",
        d.invoice_counter,
      ],
      [
        "/cac:AdditionalDocumentReference[cbc:ID='PIH']/cac:Attachment/cbc:EmbeddedDocumentBinaryObject",
        d.previous_invoice_hash,
      ],
      [
        "/cac:LegalMonetaryTotal/cbc:TaxExclusiveAmount",
        saudiMinorDecimal(d.net_minor),
      ],
      [
        "/cac:LegalMonetaryTotal/cbc:TaxInclusiveAmount",
        saudiMinorDecimal(d.gross_minor),
      ],
      [
        "/cac:AccountingSupplierParty/cac:Party/cac:PartyTaxScheme/cbc:CompanyID",
        d.seller.vat_number,
      ],
    ];
    for (const [path, v] of expected)
      if (value(base + path) !== v)
        throw Error("SDK changed issued accounting");
    const code = doc.find(base + "/cbc:InvoiceTypeCode", ns);
    if (
      code.length !== 1 ||
      code[0].content !== (d.kind === "invoice" ? "388" : "381") ||
      value(base + "/cbc:InvoiceTypeCode/@name") !==
        (d.invoice_type === "standard" ? "0100000" : "0200000")
    )
      throw Error("SDK changed invoice type");
    if (
      value(base + "/cac:LegalMonetaryTotal/cbc:PrepaidAmount") !==
        saudiMinorDecimal(d.prepaid_minor) ||
      value(base + "/cac:LegalMonetaryTotal/cbc:PayableAmount") !==
        saudiMinorDecimal(
          (BigInt(d.gross_minor) - BigInt(d.prepaid_minor)).toString(),
        )
    )
      throw Error("SDK changed paid amounts");
    if (
      d.original_invoice_id &&
      value(
        base + "/cac:BillingReference/cac:InvoiceDocumentReference/cbc:ID",
      ) !== d.original_invoice_id
    )
      throw Error("SDK changed original invoice");
    if (doc.find(base + "/cac:InvoiceLine", ns).length !== d.lines.length)
      throw Error("SDK changed invoice line count");
    for (const [index, line] of d.lines.entries()) {
      const p = base + `/cac:InvoiceLine[${index + 1}]`;
      for (const [path, expected] of [
        ["/cbc:ID", line.id],
        ["/cbc:InvoicedQuantity", String(line.quantity)],
        ["/cbc:LineExtensionAmount", saudiMinorDecimal(line.net_minor)],
        ["/cac:TaxTotal/cbc:TaxAmount", saudiMinorDecimal(line.tax_minor)],
        ["/cac:Item/cbc:Name", line.description],
        ["/cac:Price/cbc:PriceAmount", saudiMinorDecimal(line.unit_net_minor)],
      ])
        if (value(p + path) !== expected)
          throw Error("SDK changed issued line allocation");
      if (
        line.price_base_quantity &&
        value(p + "/cac:Price/cbc:BaseQuantity") !==
          String(line.price_base_quantity)
      )
        throw Error("SDK changed base quantity");
    }
    const supplier = "/cac:AccountingSupplierParty/cac:Party",
      buyer = "/cac:AccountingCustomerParty/cac:Party";
    for (const [path, party] of [
      [supplier, d.seller],
      [buyer, d.buyer],
    ] as const) {
      if (!party) continue;
      for (const [tail, expected] of [
        ["/cac:PartyLegalEntity/cbc:RegistrationName", party.name],
        ["/cac:PartyTaxScheme/cbc:CompanyID", party.vat_number],
        ["/cac:PartyIdentification/cbc:ID", party.commercial_registration],
        ["/cac:PostalAddress/cbc:StreetName", party.address.street],
        ["/cac:PostalAddress/cbc:BuildingNumber", party.address.building],
        ["/cac:PostalAddress/cbc:CitySubdivisionName", party.address.district],
        ["/cac:PostalAddress/cbc:CityName", party.address.city],
        ["/cac:PostalAddress/cbc:PostalZone", party.address.postal_code],
      ])
        if (value(base + path + tail) !== expected)
          throw Error("SDK changed invoice party");
    }
    const embeddedCertificate = value("//ds:X509Certificate");
    if (
      !new X509Certificate(
        Buffer.from(embeddedCertificate, "base64"),
      ).raw.equals(new X509Certificate(Buffer.from(token, "base64")).raw)
    )
      throw Error("SDK changed signing certificate");
    const hash = await saudiInvoiceHash(xml),
      stored = value("//ds:Reference[@Id='invoiceSignedData']/ds:DigestValue"),
      signature = value("//ds:SignatureValue");
    if (
      hash !== stored ||
      !verify(
        "sha256",
        Buffer.from(hash, "base64"),
        { key, dsaEncoding: "der" },
        Buffer.from(signature, "base64"),
      )
    )
      throw Error("Invalid ZATCA cryptographic stamp");
    const qr = value(
      "/i:Invoice/cac:AdditionalDocumentReference[cbc:ID='QR']/cac:Attachment/cbc:EmbeddedDocumentBinaryObject",
    );
    if (qr.length > 4096 || Buffer.from(qr, "base64").toString("base64") !== qr)
      throw Error("Invalid production QR");
    // Phase-2 tags 6/7 are base64 TEXT in ZATCA's SDK, not binary digest/P1363 data.
    const bytes = Buffer.from(qr, "base64"),
      tags = new Map<number, Buffer>();
    let at = 0;
    while (at < bytes.length) {
      if (at + 2 > bytes.length) throw Error();
      const tag = bytes[at],
        length = bytes[at + 1];
      if (tags.has(tag) || at + 2 + length > bytes.length) throw Error();
      tags.set(tag, bytes.subarray(at + 2, at + 2 + length));
      at += 2 + length;
    }
    for (const [tag, v] of [
      [1, d.seller.name],
      [2, d.seller.vat_number],
      [3, d.issued_at],
      [4, saudiMinorDecimal(d.gross_minor)],
      [5, saudiMinorDecimal(d.tax_minor)],
      [6, hash],
      [7, signature],
    ] as const)
      if (tags.get(tag)?.toString() !== v)
        throw Error("QR differs from issued document");
    if (
      !tags
        .get(8)
        ?.equals(createPublicKey(key).export({ type: "spki", format: "der" }))
    )
      throw Error("QR public key differs");
    const [{ AsnConvert }, { Certificate }] = await Promise.all([
      import("@peculiar/asn1-schema"),
      import("@peculiar/asn1-x509"),
    ]);
    const cert = AsnConvert.parse(Buffer.from(token, "base64"), Certificate);
    if (tags.get(9) && !tags.get(9)!.equals(Buffer.from(cert.signatureValue)))
      throw Error("QR certificate signature differs");
    if ([...tags.keys()].some((t) => t < 1 || t > 9))
      throw Error("Unexpected QR tag");
    if (
      !tags.get(8)?.length ||
      (d.invoice_type === "simplified" && !tags.get(9)?.length)
    )
      throw Error("Production QR certificate fields missing");
    return { invoice_hash: hash, qr };
  } finally {
    doc.dispose();
  }
}
