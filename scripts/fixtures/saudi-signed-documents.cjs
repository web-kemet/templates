// Synthetic signing fixture only. No merchant key, authority call, or .env.
const { generateKeyPairSync } = require("node:crypto");
const { mkdtempSync, writeFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { execFileSync } = require("node:child_process");
const { fixture } = require("../../tests/helpers/saudi-unsigned-fixture.cjs");
const {
  signSaudiSimulationPreparation: sign,
} = require("../../apps/backend/.medusa/server/src/lib/fiscal/saudi-xml-signature.js");
(async () => {
  const dir = mkdtempSync(join(tmpdir(), "synthetic-saudi-schema-signature-"));
  try {
    const { privateKey } = generateKeyPairSync("ec", {
      namedCurve: "secp256k1",
    });
    const path = join(dir, "key.pem");
    writeFileSync(path, privateKey.export({ type: "pkcs8", format: "pem" }), {
      mode: 0o600,
    });
    const certificate = execFileSync(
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
      { stdio: ["ignore", "pipe", "pipe"] },
    ).toString("base64");
    const time = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
    const output = [];
    for (const kind of ["invoice", "credit_note"])
      for (const invoice_type of ["standard", "simplified"]) {
        const d = fixture();
        Object.assign(d, { kind, invoice_type });
        if (kind === "credit_note")
          Object.assign(d, {
            original_invoice_id: "ORIGINAL",
            reason: "Return",
          });
        if (invoice_type === "simplified") delete d.buyer;
        output.push({
          name: `signed-${kind}-${invoice_type}`,
          xml: (await sign(d, privateKey, certificate, time)).xml,
        });
      }
    process.stdout.write(JSON.stringify(output));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
})().catch(() => {
  console.error("Synthetic signed schema fixture failed");
  process.exitCode = 1;
});
