// Synthetic CA only. Never used by application configuration or real authority transport.
const { execFileSync } = require("node:child_process");
const { writeFileSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { X509Certificate } = require("node:crypto");
function root(dir) {
  const path = join(dir, "root.pem"),
    key = join(dir, "root.key");
  execFileSync(
    "openssl",
    [
      "req",
      "-new",
      "-x509",
      "-newkey",
      "ec",
      "-pkeyopt",
      "ec_paramgen_curve:prime256v1",
      "-nodes",
      "-keyout",
      key,
      "-out",
      path,
      "-days",
      "2",
      "-subj",
      "/CN=Synthetic Fiscal Test CA",
      "-addext",
      "basicConstraints=critical,CA:TRUE",
      "-addext",
      "keyUsage=critical,keyCertSign,cRLSign",
    ],
    { stdio: "ignore" },
  );
  const pem = readFileSync(path, "utf8");
  return {
    pem,
    path,
    key,
    fingerprint: new X509Certificate(pem).fingerprint256.replace(/:/g, ""),
  };
}
function leaf(dir, ca, csr, index = 1) {
  const request = join(dir, `request-${index}.pem`),
    extensions = join(dir, "leaf.ext"),
    path = join(dir, `leaf-${index}.der`);
  writeFileSync(request, csr, { mode: 0o600 });
  writeFileSync(
    extensions,
    "basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature\nsubjectKeyIdentifier=hash\nauthorityKeyIdentifier=keyid,issuer\n",
  );
  execFileSync(
    "openssl",
    [
      "x509",
      "-req",
      "-in",
      request,
      "-CA",
      ca.path,
      "-CAkey",
      ca.key,
      "-CAcreateserial",
      "-days",
      "2",
      "-copy_extensions",
      "copy",
      "-extfile",
      extensions,
      "-outform",
      "DER",
      "-out",
      path,
    ],
    { stdio: "ignore" },
  );
  return readFileSync(path).toString("base64");
}
function identity() {
  return {
    common_name: "Synthetic Production EGS",
    organization: "Synthetic Saudi متجر",
    organizational_unit: "Branch",
    serial_number: "1-Bubbles|2-1.0|3-synthetic",
    vat_number: "310000000000003",
    invoice_type: "1100",
    registered_address: "Synthetic Riyadh",
    business_category: "Retail",
  };
}
function seller() {
  return {
    name: "Synthetic Saudi متجر",
    vat_number: "310000000000003",
    commercial_registration: "1234567890",
    address: {
      street: "Synthetic Street",
      building: "1234",
      district: "District",
      city: "Riyadh",
      postal_code: "12345",
      additional_number: "1234",
      country: "SA",
    },
  };
}
function source(kind = "invoice") {
  return {
    schema: 1,
    purpose: "native_order_document_source_not_issued",
    kind,
    order_id: "order_synthetic",
    payment_id: "pay_synthetic",
    currency: "sar",
    occurred_at: new Date().toISOString(),
    components: [
      {
        id: "item:ordli_synthetic",
        description: "منتج الاختبار <script>",
        quantity: 2,
        gross_minor: "2200",
        net_minor: "1913",
        tax_minor: "287",
      },
    ],
    gross_minor: "2200",
    net_minor: "1913",
    tax_minor: "287",
    allocation_policy: "original_capture_largest_remainder_v1",
    buyer_address: null,
  };
}
module.exports = { root, leaf, identity, seller, source };
