const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const {
  Modules,
  ContainerRegistrationKeys,
} = require("@medusajs/framework/utils");
exports.default = async ({ container }) => {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  assert.equal(process.cwd(), process.env.CHECKOUT_NATIVE_PROBE_DIR);
  const fiscal = container.resolve("zatca");
  const orders = container.resolve(Modules.ORDER);
  const order = await orders.createOrders({
    currency_code: "sar",
    items: [{ title: "Synthetic unpaid fixture", quantity: 2, unit_price: 50 }],
  });
  const command = {
    namespace: "native_fixture",
    key: randomBytes(16).toString("hex"),
    order_id: order.id,
    kind: "invoice",
    snapshot: {
      schema: 1,
      purpose: "sandbox_preparation_not_issued",
      currency: "sar",
      supplier: {
        name: "Synthetic Seller",
        address: "Synthetic address",
        vat_number: "300000000000003",
      },
      lines: [
        {
          id: order.items[0].id,
          quantity: 2,
          net_minor: "10000",
          tax_minor: "0",
        },
      ],
      net_minor: "10000",
      tax_minor: "0",
      gross_minor: "10000",
    },
  };
  const reserved = await fiscal.reserveSandboxSnapshot(command);
  assert.equal(reserved.number, 1);
  const persisted = await fiscal.retrieveInvoice(reserved.id);
  assert.equal(persisted.sandbox_number, 1);
  assert.equal(persisted.sandbox_digest, reserved.digest);
  assert.equal(persisted.status, "draft");
  assert.equal(persisted.environment, "sandbox");
  assert.deepEqual(persisted.snapshot, command.snapshot);
  assert.equal((await fiscal.reserveSandboxSnapshot(command)).created, false);
  await assert.rejects(
    fiscal.updateInvoices({ id: reserved.id, status: "accepted" }),
    /immutable/,
  );
  assert.equal((await fiscal.retrieveInvoice(reserved.id)).status, "draft");
  assert.equal((await orders.retrieveOrder(order.id)).status, order.status);
  const { saudiUnsignedSnapshot } = require(
    process.env.CHECKOUT_MERCHANT_MODULE_ROOT +
      "/lib/fiscal/saudi-snapshot-preparation.js",
  );
  const structuredDoc = {
    id: "PREPARATION",
    uuid: "4f45abc0-dc9e-4b65-b229-caa94e883f8c",
    kind: "invoice",
    invoice_type: "simplified",
    issued_at: "2026-12-09T12:00:00Z",
    delivery_date: "2026-12-09",
    invoice_counter: "1",
    previous_invoice_hash: Buffer.alloc(32, 1).toString("base64"),
    seller: {
      name: "Synthetic Seller",
      vat_number: "300000000000003",
      commercial_registration: "1234567890",
      address: {
        street: "Street",
        building: "1234",
        district: "District",
        city: "Riyadh",
        postal_code: "12345",
        country: "SA",
      },
    },
    payment_means: "10",
    lines: [
      {
        id: order.items[0].id,
        description: "Synthetic item",
        quantity: 2,
        unit_net_minor: "5000",
        net_minor: "10000",
        tax_minor: "1500",
      },
    ],
    net_minor: "10000",
    tax_minor: "1500",
    gross_minor: "11500",
    prepaid_minor: "0",
  };
  const structuredReserved = await fiscal.reserveSandboxSnapshot({
    namespace: "native_structured",
    key: randomBytes(16).toString("hex"),
    order_id: order.id,
    kind: "invoice",
    snapshot: saudiUnsignedSnapshot(structuredDoc),
  });
  structuredDoc.id = structuredReserved.id;
  const preview = await fiscal.prepareSaudiSandboxDocument(
    "native_structured",
    structuredReserved.id,
    structuredDoc,
  );
  assert.equal(preview.submission_ready, false);
  assert.equal(preview.binding.snapshot_digest, structuredReserved.digest);
  assert.equal(preview.binding.order_id, order.id);
  assert.equal(
    (await fiscal.retrieveInvoice(structuredReserved.id)).status,
    "draft",
  );
  await assert.rejects(
    fiscal.prepareSaudiSandboxDocument(
      "wrong_namespace",
      structuredReserved.id,
      structuredDoc,
    ),
  );
  const changed = structuredClone(structuredDoc);
  changed.seller.address.city = "Other city";
  await assert.rejects(
    fiscal.prepareSaudiSandboxDocument(
      "native_structured",
      structuredReserved.id,
      changed,
    ),
    /differs/,
  );
  assert.equal((await orders.retrieveOrder(order.id)).status, order.status);
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const {
    reserveZatcaSimulationSubmission,
    dispatchZatcaSimulationSubmission,
  } = require(
    process.env.CHECKOUT_MERCHANT_MODULE_ROOT +
      "/lib/fiscal/zatca-simulation-outbox.js",
  );
  const staged = await reserveZatcaSimulationSubmission(db, {
    namespace: "native_fixture",
    key: randomBytes(16).toString("hex"),
    document_id: reserved.id,
    credential_version: "simulation_fixture_version",
    submission: {
      operation: "compliance",
      uuid: "4f45abc0-dc9e-4b65-b229-caa94e883f8c",
      invoice_hash: Buffer.alloc(32, 1).toString("base64"),
      invoice: Buffer.from(
        "<Invoice>opaque synthetic fixture, not signed</Invoice>",
      ).toString("base64"),
    },
  });
  assert.equal(staged.state, "prepared");
  let calls = 0;
  const completed = await dispatchZatcaSimulationSubmission(
    db,
    "native_fixture",
    staged.id,
    async (version) => {
      assert.equal(version, "simulation_fixture_version");
      return {
        binary_security_token: Buffer.from(
          "synthetic-not-a-certificate",
        ).toString("base64"),
        secret: "synthetic-private-secret",
      };
    },
    async () => {
      calls++;
      return new Response(
        JSON.stringify({
          validationResults: {
            status: "PASS",
            warningMessages: [],
            errorMessages: [],
          },
        }),
        { headers: { "content-type": "application/json" } },
      );
    },
  );
  assert.equal(completed.state, "validation_passed");
  await dispatchZatcaSimulationSubmission(
    db,
    "native_fixture",
    staged.id,
    async () => {
      assert.fail("must not resolve twice");
    },
    async () => {
      assert.fail("must not dispatch twice");
    },
  );
  assert.equal(calls, 1);
  assert.equal((await fiscal.retrieveInvoice(reserved.id)).status, "draft");
  console.log(
    "PASS actual native fiscal module migration/service/ORM, immutable snapshots, snapshot-bound unsigned Saudi preparation and durable single-dispatch simulation outbox; synthetic authority response does not promote invoice status; unpaid preparation is not issuance/payment validation; order unchanged",
  );
};
