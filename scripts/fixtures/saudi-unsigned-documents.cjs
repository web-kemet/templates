const { fixture } = require("../../tests/helpers/saudi-unsigned-fixture.cjs");
const {
  buildSaudiUnsignedPreparation: build,
} = require("../../apps/backend/.medusa/server/src/lib/fiscal/saudi-unsigned-document.js");
const output = [];
for (const kind of ["invoice", "credit_note"]) {
  for (const invoice_type of ["standard", "simplified"]) {
    const d = fixture();
    Object.assign(d, { kind, invoice_type });
    if (kind === "credit_note")
      Object.assign(d, {
        original_invoice_id: "ORIGINAL",
        reason: "Returned & refunded",
      });
    if (invoice_type === "simplified") delete d.buyer;
    output.push({ name: `${kind}-${invoice_type}`, xml: build(d).xml });
  }
}
const prepaid = fixture();
prepaid.prepaid_minor = "100";
output.push({ name: "invoice-part-prepaid", xml: build(prepaid).xml });
process.stdout.write(JSON.stringify(output));
