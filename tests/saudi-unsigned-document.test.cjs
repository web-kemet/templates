const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve("apps/backend/package.json"));
const { buildSaudiUnsignedPreparation: build, saudiMinorDecimal } = req(
  "./.medusa/server/src/lib/fiscal/saudi-unsigned-document.js",
);
const { DOMParser } = require("@xmldom/xmldom");
function fixture() {
  const seller = {
    name: "متجر & Sons <test>",
    vat_number: "310000000000003",
    commercial_registration: "1234567890",
    address: {
      street: "Street",
      building: "1234",
      district: "District",
      city: "Riyadh",
      postal_code: "12345",
      country: "SA",
    },
  };
  return {
    id: "INV-1",
    uuid: "4f45abc0-dc9e-4b65-b229-caa94e883f8c",
    kind: "invoice",
    invoice_type: "standard",
    issued_at: "2026-12-09T12:00:00Z",
    delivery_date: "2026-12-09",
    invoice_counter: "1",
    previous_invoice_hash: Buffer.alloc(32, 1).toString("base64"),
    seller,
    buyer: structuredClone(seller),
    payment_means: "10",
    lines: [
      {
        id: "1",
        description: 'Item <script> & "quoted"',
        quantity: 2,
        unit_net_minor: "100",
        net_minor: "200",
        tax_minor: "30",
      },
    ],
    net_minor: "200",
    tax_minor: "30",
    gross_minor: "230",
    prepaid_minor: "0",
  };
}
function parse(xml) {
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
test("all four narrow document variants serialize escaped, well-formed XML without claiming issuance", () => {
  for (const kind of ["invoice", "credit_note"])
    for (const invoice_type of ["standard", "simplified"]) {
      const d = fixture();
      Object.assign(d, { kind, invoice_type });
      if (kind === "credit_note")
        Object.assign(d, {
          original_invoice_id: "ORIGINAL",
          reason: "Returned & refunded",
        });
      if (invoice_type === "simplified") delete d.buyer;
      const out = build(d);
      assert.equal(out.submission_ready, false);
      assert.equal(out.purpose, "unsigned_saudi_preparation");
      assert.equal(out.qr_phase, "basic_five_fields_not_phase2");
      const xml = parse(out.xml);
      assert.equal(xml.documentElement.localName, "Invoice");
      assert.equal(
        xml.getElementsByTagName("cbc:Name")[0].textContent,
        d.lines[0].description,
      );
      assert.equal(
        xml.getElementsByTagName("cbc:InvoiceTypeCode")[0].textContent,
        kind === "invoice" ? "388" : "381",
      );
      assert.equal(
        xml.getElementsByTagName("cbc:PayableAmount")[0].textContent,
        "2.30",
      );
      assert.equal(xml.getElementsByTagName("ds:Signature").length, 0);
    }
});
test("basic QR uses UTF-8 byte lengths and exactly five fields", () => {
  const d = fixture(),
    bytes = Buffer.from(build(d).basic_qr_payload, "base64");
  const fields = [];
  let offset = 0;
  while (offset < bytes.length) {
    const tag = bytes[offset++],
      length = bytes[offset++];
    fields.push([
      tag,
      bytes.subarray(offset, offset + length).toString("utf8"),
    ]);
    offset += length;
  }
  assert.equal(offset, bytes.length);
  assert.deepEqual(fields, [
    [1, d.seller.name],
    [2, d.seller.vat_number],
    [3, d.issued_at],
    [4, "2.30"],
    [5, "0.30"],
  ]);
  assert.equal(saudiMinorDecimal("1"), "0.01");
});
test("reject unsupported inputs, inconsistent money, unsafe XML and incomplete credit/standard documents", () => {
  const mutations = [
    (d) => (d.currency = "USD"),
    (d) => (d.kind = ["invoice"]),
    (d) => (d.payment_means = 10),
    (d) => delete d.buyer,
    (d) => (d.kind = "credit_note"),
    (d) => (d.reason = "unexpected"),
    (d) => (d.lines[0].quantity = 1.5),
    (d) => (d.lines[0].tax_minor = "31"),
    (d) => (d.gross_minor = "231"),
    (d) => (d.prepaid_minor = "231"),
    (d) => d.lines.push(structuredClone(d.lines[0])),
    (d) => (d.issued_at = "2026-02-30T12:00:00Z"),
    (d) => (d.delivery_date = "2026-02-30"),
    (d) => (d.seller.name = "bad\u0000"),
    (d) => (d.seller.name = "م".repeat(128)),
    (d) => (d.seller.address.country = "TR"),
    (d) => (d.seller.vat_number = "123"),
    (d) => (d.previous_invoice_hash = "not a hash"),
    (d) => (d.lines[0].unit_net_minor = "01"),
  ];
  for (const mutate of mutations) {
    const d = fixture();
    mutate(d);
    assert.throws(() => build(d));
  }
});
module.exports = { fixture };
