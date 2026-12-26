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

module.exports = { fixture };
