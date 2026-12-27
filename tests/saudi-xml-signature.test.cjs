const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve, join } = require("node:path");
const { mkdtempSync, writeFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { execFileSync } = require("node:child_process");
const { generateKeyPairSync, createHash, verify } = require("node:crypto");
const { DOMParser } = require("@xmldom/xmldom");
const { fixture } = require("./helpers/saudi-unsigned-fixture.cjs");
const req = createRequire(resolve("apps/backend/package.json"));
const {
  signSaudiSimulationPreparation: sign,
  saudiInvoiceHash: hash,
  saudiCanonicalXml: canonical,
} = req("./.medusa/server/src/lib/fiscal/saudi-xml-signature.js");
const DS = "http://www.w3.org/2000/09/xmldsig#";
const INV = "urn:oasis:names:specification:ubl:schema:xsd:Invoice-2";
const EXT =
  "urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2";
const CAC =
  "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2";
const CBC =
  "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2";
const digest = (s) => createHash("sha256").update(s).digest("base64");
function parsed(xml) {
  const errors = [];
  const doc = new DOMParser({
    errorHandler: {
      warning: (e) => errors.push(e),
      error: (e) => errors.push(e),
      fatalError: (e) => errors.push(e),
    },
  }).parseFromString(xml, "application/xml");
  assert.deepEqual(errors, []);
  return doc;
}
function certificate(key, path) {
  writeFileSync(path, key.export({ type: "pkcs8", format: "pem" }), {
    mode: 0o600,
  });
  return execFileSync(
    "openssl",
    [
      "req",
      "-new",
      "-x509",
      "-key",
      path,
      "-subj",
      "/O=Synthetic, Company/CN=Issuer $&",
      "-days",
      "1",
      "-outform",
      "DER",
      "-addext",
      "basicConstraints=critical,CA:FALSE",
    ],
    { stdio: ["ignore", "pipe", "pipe"] },
  );
}
test("C14N 1.1 preserves significant whitespace, normalizes attributes and excludes namespaces rather than arbitrary prefix spelling", async () => {
  const root = `<Invoice xmlns="${INV}" xmlns:e="${EXT}" xmlns:c="${CAC}" xmlns:b="${CBC}" z="2" a="1">`;
  const content = "<b:ID>test</b:ID><b:Note> A &amp; B </b:Note>";
  const xml =
    root +
    "<e:UBLExtensions><e:UBLExtension/></e:UBLExtensions>" +
    content +
    "<c:AdditionalDocumentReference><b:ID>QR</b:ID><b:UUID>opaque</b:UUID></c:AdditionalDocumentReference><c:Signature/></Invoice>";
  const expected = `<Invoice xmlns="${INV}" xmlns:b="${CBC}" xmlns:c="${CAC}" xmlns:e="${EXT}" a="1" z="2">${content}</Invoice>`;
  assert.equal(await canonical(xml), expected);
  assert.equal(await hash(xml), digest(expected));
  assert.equal(await hash(xml.replace("opaque", "changed")), await hash(xml));
  assert.notEqual(
    await hash(xml.replace("test", "different")),
    await hash(xml),
  );
  assert.notEqual(
    await hash(xml.replace("<b:ID>test", "\n<b:ID>test")),
    await hash(xml),
  );
  assert.equal(
    await hash(xml.replace('z="2" a="1"', 'a="1" z="2"')),
    await hash(xml),
  );
});
test("canonical subtree uses C14N 1.1 xml:id inheritance rule and rejects unsafe or malformed input", async () => {
  const xml = `<Invoice xmlns="${INV}" xmlns:ext="${EXT}" xml:id="outer" xml:lang="en"><ext:UBLExtensions><ext:UBLExtension><ext:ExtensionContent><ds:Signature xmlns:ds="${DS}" Id="signature"><ds:SignedInfo/></ds:Signature></ext:ExtensionContent></ext:UBLExtension></ext:UBLExtensions></Invoice>`;
  const info = await canonical(xml, "signed_info");
  assert.doesNotMatch(info, /xml:id/);
  assert.match(info, /xml:lang="en"/);
  for (const input of [
    '<!DOCTYPE Invoice [<!ENTITY x SYSTEM "file:///etc/passwd">]>' + xml,
    xml.replace("</Invoice>", ""),
    "<notInvoice/>",
    "<?external instruction?>" + xml,
    "x".repeat(1048577),
    xml.replace("<ds:SignedInfo/>", "<ds:SignedInfo/><ds:SignedInfo/>"),
  ])
    await assert.rejects(canonical(input, "signed_info"));
  await assert.rejects(canonical(xml, "wrong"));
});
test("generated signed XML binds invoice and XAdES digests and verifies independently with OpenSSL", async () => {
  const dir = mkdtempSync(join(tmpdir(), "synthetic-saudi-signature-"));
  try {
    const { privateKey, publicKey } = generateKeyPairSync("ec", {
      namedCurve: "secp256k1",
    });
    const cert = certificate(privateKey, join(dir, "key.pem"));
    const token = cert.toString("base64");
    const now = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
    for (const kind of ["invoice", "credit_note"])
      for (const invoice_type of ["standard", "simplified"]) {
        const d = fixture();
        Object.assign(d, { kind, invoice_type });
        if (kind === "credit_note")
          Object.assign(d, {
            original_invoice_id: "ORIGINAL",
            reason: "Return & refund",
          });
        if (invoice_type === "simplified") delete d.buyer;
        const out = await sign(d, privateKey, token, now);
        assert.equal(out.submission_ready, false);
        assert.equal(out.authority_interoperability_verified, false);
        assert.equal(out.qr_phase, "not_generated");
        assert.equal(out.signature_encoding, "xmldsig_ieee_p1363");
        const doc = parsed(out.xml);
        assert.equal(
          doc.getElementsByTagNameNS(DS, "X509IssuerName")[0].textContent,
          "CN=Issuer $&,O=Synthetic\\, Company",
        );
        const values = doc.getElementsByTagNameNS(DS, "DigestValue");
        assert.equal(values[0].textContent, await hash(out.xml));
        assert.equal(
          values[1].textContent,
          digest(await canonical(out.xml, "signed_properties")),
        );
        assert.equal(values[2].textContent, digest(cert));
        const signature = Buffer.from(
          doc.getElementsByTagNameNS(DS, "SignatureValue")[0].textContent,
          "base64",
        );
        assert.equal(signature.length, 64);
        const info = Buffer.from(await canonical(out.xml, "signed_info"));
        assert.equal(
          verify(
            "sha256",
            info,
            { key: publicKey, dsaEncoding: "ieee-p1363" },
            signature,
          ),
          true,
        );
        assert.equal(
          verify(
            "sha256",
            Buffer.concat([info, Buffer.from("tampered")]),
            { key: publicKey, dsaEncoding: "ieee-p1363" },
            signature,
          ),
          false,
        );
        const { Integer, Sequence } = await import(req.resolve("asn1js"));
        const valuesDER = [
          signature.subarray(0, 32),
          signature.subarray(32),
        ].map((value) => {
          while (value.length > 1 && value[0] === 0) value = value.subarray(1);
          if (value[0] & 128) value = Buffer.concat([Buffer.from([0]), value]);
          return new Integer({ valueHex: Uint8Array.from(value).buffer });
        });
        writeFileSync(
          join(dir, "sig.der"),
          Buffer.from(new Sequence({ value: valuesDER }).toBER(false)),
        );
        writeFileSync(join(dir, "info.xml"), info);
        writeFileSync(
          join(dir, "pub.pem"),
          publicKey.export({ type: "spki", format: "pem" }),
        );
        assert.match(
          execFileSync(
            "openssl",
            [
              "dgst",
              "-sha256",
              "-verify",
              join(dir, "pub.pem"),
              "-signature",
              join(dir, "sig.der"),
              join(dir, "info.xml"),
            ],
            { encoding: "utf8" },
          ),
          /Verified OK/,
        );
        assert.notEqual(
          await hash(
            out.xml.replace("Item &lt;script&gt;", "CHANGED &lt;script&gt;"),
          ),
          out.invoice_hash,
        );
        assert.doesNotMatch(
          out.xml,
          /__INVOICE_DIGEST__|__PROPERTIES_DIGEST__|__SIGNATURE_VALUE__|BEGIN PRIVATE KEY/,
        );
      }
    await assert.rejects(
      sign(fixture(), privateKey, token, "2026-02-30T00:00:00Z"),
      /Invalid/,
    );
    await assert.rejects(
      sign(fixture(), privateKey, token, "2000-01-01T00:00:00Z"),
      /outside/,
    );
    await assert.rejects(
      sign(
        fixture(),
        generateKeyPairSync("ec", { namedCurve: "secp256k1" }).privateKey,
        token,
        now,
      ),
      /binding failed/,
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
