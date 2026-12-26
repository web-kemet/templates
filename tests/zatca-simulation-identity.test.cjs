const test = require("node:test");
const { mkdtempSync, writeFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const { execFileSync } = require("node:child_process");
const {
  randomBytes,
  generateKeyPairSync,
  createPublicKey,
  sign,
  verify,
} = require("node:crypto");
const req = createRequire(resolve("apps/backend/package.json"));
const {
  createZatcaSimulationIdentity: generate,
  createZatcaSimulationCsr: csr,
  zatcaSimulationIdentity: normalize,
  checkZatcaSimulationCertificate: checkCertificate,
} = req("./.medusa/server/src/lib/fiscal/zatca-simulation-identity.js");
const { AsnConvert } = req("@peculiar/asn1-schema");
const { CertificationRequest } = req("@peculiar/asn1-csr");
const { Extensions, GeneralNames } = req("@peculiar/asn1-x509");
const vault = req("./.medusa/server/src/lib/fiscal/zatca-identity-vault.js");
const identity = () => ({
  common_name: "Synthetic Device",
  organization: "متجر اختباري",
  organizational_unit: "Riyadh Branch",
  serial_number: "1-Bubbles|2-1.0|3-synthetic-device",
  vat_number: "300000000000003",
  invoice_type: "1100",
  registered_address: "Synthetic address, Riyadh",
  business_category: "Retail",
});
const context = {
  installation: "synthetic_install",
  version: "zic_" + "1".repeat(32),
};
const keyring = () => ({
  installation: context.installation,
  active: "key_one",
  keys: new Map([["key_one", randomBytes(32)]]),
});
function parse(pem) {
  return AsnConvert.parse(
    Buffer.from(pem.replace(/-----[^\n]+-----|\s/g, ""), "base64"),
    CertificationRequest,
  );
}
test("simulation CSR independently verifies in OpenSSL and binds exact ASN.1 fields without config interpolation", async () => {
  const d = identity();
  d.common_name = "Device # [safe] $literal";
  const result = await generate(d);
  const verified = execFileSync("openssl", ["req", "-verify", "-noout"], {
    input: result.csr_pem,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  });
  assert.equal(verified, "");
  assert.equal(result.private_key.asymmetricKeyDetails.namedCurve, "secp256k1");
  const parsed = parse(result.csr_pem);
  assert.equal(parsed.signatureAlgorithm.algorithm, "1.2.840.10045.4.3.2");
  assert.equal(parsed.signatureAlgorithm.parameters, undefined);
  const subject = Object.fromEntries(
    parsed.certificationRequestInfo.subject.map((rdn) => [
      rdn[0].type,
      rdn[0].value.toString(),
    ]),
  );
  assert.equal(subject["2.5.4.6"], "SA");
  assert.equal(subject["2.5.4.10"], d.organization);
  assert.equal(subject["2.5.4.3"], d.common_name);
  const ext = AsnConvert.parse(
    parsed.certificationRequestInfo.attributes[0].values[0],
    Extensions,
  );
  const template = ext.find((e) => e.extnID === "1.3.6.1.4.1.311.20.2")
    .extnValue.buffer;
  assert.equal(Buffer.from(template)[0], 0x13);
  assert.equal(
    Buffer.from(template).subarray(2).toString(),
    "PREZATCA-Code-Signing",
  );
  const san = AsnConvert.parse(
    ext.find((e) => e.extnID === "2.5.29.17").extnValue.buffer,
    GeneralNames,
  );
  const names = Object.fromEntries(
    san[0].directoryName.map((r) => [r[0].type, r[0].value.toString()]),
  );
  assert.equal(names["0.9.2342.19200300.100.1.1"], d.vat_number);
  assert.equal(names["2.5.4.4"], d.serial_number);
  assert.equal(names["2.5.4.12"], "1100");
  assert.equal(names["2.5.4.26"], d.registered_address);
  assert.equal(names["2.5.4.15"], d.business_category);
  const again = await csr(d, result.private_key);
  assert.equal(again.public_key_spki, result.public_key_spki);
  assert.equal(
    Buffer.from(result.csr_base64, "base64").toString(),
    result.csr_pem,
  );
  assert.notEqual((await generate(d)).public_key_spki, result.public_key_spki);
});
test("identity validation is bounded, detached, group-aware and refuses production or arbitrary fields", async () => {
  const d = identity(),
    copy = normalize(d);
  d.organization = "changed";
  assert.notEqual(copy.organization, d.organization);
  for (const mutate of [
    (d) => (d.environment = "production"),
    (d) => (d.country = "US"),
    (d) => (d.vat_number = "123"),
    (d) => (d.invoice_type = "1111"),
    (d) => (d.serial_number = "not-a-device"),
    (d) => (d.common_name = "bad\n"),
    (d) => (d.organization = "م".repeat(101)),
    (d) => (d.common_name = ["device"]),
    (d) => (d.vat_number = "300000000010003"),
  ]) {
    const d = identity();
    mutate(d);
    assert.throws(() => normalize(d), /Invalid ZATCA simulation identity/);
  }
  const group = identity();
  group.vat_number = "300000000010003";
  group.organizational_unit = "1234567890";
  assert.equal(normalize(group).organizational_unit, "1234567890");
  const wrong = generateKeyPairSync("ec", {
    namedCurve: "prime256v1",
  }).privateKey;
  await assert.rejects(csr(identity(), wrong), /key unavailable/);
});
test("sealed identity exposes no raw private PEM and preserves key across authenticated decryption/keyring rotation", async () => {
  const ring = keyring(),
    bundle = await vault.createSealedZatcaSimulationIdentity(
      identity(),
      context,
      ring,
    );
  const serialized = JSON.stringify(bundle);
  assert.doesNotMatch(serialized, /BEGIN PRIVATE KEY|BEGIN EC PRIVATE KEY/);
  const key = vault.openZatcaSimulationPrivateKey(
    bundle.sealed_private_key,
    context,
    ring,
  );
  assert.equal(
    createPublicKey(key)
      .export({ type: "spki", format: "der" })
      .toString("base64"),
    bundle.public_key_spki,
  );
  const message = Buffer.from("synthetic signing functional check");
  assert.equal(
    verify(
      "sha256",
      message,
      createPublicKey(key),
      sign("sha256", message, key),
    ),
    true,
  );
  ring.keys.set("key_two", randomBytes(32));
  ring.active = "key_two";
  assert.equal(
    vault.openZatcaSimulationPrivateKey(
      bundle.sealed_private_key,
      context,
      ring,
    ).asymmetricKeyType,
    "ec",
  );
  assert.equal(
    vault.sealZatcaIdentityField(
      "synthetic-secret",
      { ...context, field: "secret" },
      ring,
    ).key_id,
    "key_two",
  );
});
test("fiscal envelopes refuse tampering, field/version/installation swaps, lost keys and malformed inputs", async () => {
  const ring = keyring(),
    field = { ...context, field: "secret" },
    envelope = vault.sealZatcaIdentityField("private-sentinel", field, ring);
  assert.equal(
    vault.openZatcaIdentityField(envelope, field, ring),
    "private-sentinel",
  );
  assert.notEqual(
    vault.sealZatcaIdentityField("private-sentinel", field, ring).nonce,
    envelope.nonce,
  );
  for (const changed of [
    { ...field, field: "private_key" },
    { ...field, version: "zic_" + "2".repeat(32) },
    { ...field, installation: "other" },
    { ...field, environment: "production" },
  ])
    assert.throws(
      () => vault.openZatcaIdentityField(envelope, changed, ring),
      /vault unavailable/,
    );
  for (const changed of [
    { ...envelope, tag: "A".repeat(22) },
    { ...envelope, ciphertext: "AAAA" },
    { ...envelope, extra: "bad" },
    { ...envelope, key_id: "missing" },
    { ...envelope, nonce: "bad" },
  ])
    assert.throws(
      () => vault.openZatcaIdentityField(changed, field, ring),
      /vault unavailable/,
    );
  assert.throws(
    () => vault.openZatcaIdentityField(envelope, field, keyring()),
    /vault unavailable/,
  );
  assert.throws(
    () => vault.sealZatcaIdentityField("x".repeat(24001), field, ring),
    /vault unavailable/,
  );
});
test("certificate local binding rejects wrong key/curve, expiration and placeholders; does not claim trust", async () => {
  const generated = await generate(identity());
  const directory = mkdtempSync(join(tmpdir(), "synthetic-zatca-identity-"));
  const path = join(directory, "synthetic.pem");
  let der;
  try {
    writeFileSync(
      path,
      generated.private_key.export({ type: "pkcs8", format: "pem" }),
      { mode: 0o600 },
    );
    der = execFileSync(
      "openssl",
      [
        "req",
        "-new",
        "-x509",
        "-key",
        path,
        "-subj",
        "/CN=Synthetic",
        "-days",
        "1",
        "-outform",
        "DER",
        "-addext",
        "basicConstraints=critical,CA:FALSE",
      ],
      {
        input: generated.private_key.export({ type: "pkcs8", format: "pem" }),
        stdio: ["pipe", "pipe", "pipe"],
      },
    );
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
  const token = der.toString("base64"),
    result = checkCertificate(token, generated.private_key);
  assert.equal(result.issuer_trust_verified, false);
  assert.equal(result.merchant_identity_verified, false);
  const other = await generate(identity());
  assert.throws(
    () => checkCertificate(token, other.private_key),
    /binding failed/,
  );
  assert.throws(
    () =>
      checkCertificate(
        token,
        generated.private_key,
        Date.parse(result.valid_to),
      ),
    /binding failed/,
  );
  assert.throws(
    () =>
      checkCertificate(
        token,
        generated.private_key,
        Date.parse(result.valid_from) - 1,
      ),
    /binding failed/,
  );
  assert.throws(
    () =>
      checkCertificate(
        Buffer.from("SYNTHETIC_NOT_CERT").toString("base64"),
        generated.private_key,
      ),
    /binding failed/,
  );
  assert.throws(
    () => checkCertificate(der.toString("base64") + "=", generated.private_key),
    /binding failed/,
  );
});
