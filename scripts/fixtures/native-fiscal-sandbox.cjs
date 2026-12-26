const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { Modules } = require("@medusajs/framework/utils");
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
  console.log(
    "PASS actual native fiscal module migration/service/ORM retrieval and immutable update rejection; preparation on an unpaid fixture is not issuance/payment validation; order unchanged",
  );
};
