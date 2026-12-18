// Disposable native schema only: native customer/address/order modules, no auth account provisioning or live data.
const assert = require("node:assert/strict");
const {
  Modules,
  ContainerRegistrationKeys,
} = require("@medusajs/framework/utils");
exports.default = async function ({ container }) {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  assert.equal(process.env.CHECKOUT_NATIVE_PROBE_DIR, process.cwd());
  const root = process.env.CHECKOUT_MERCHANT_MODULE_ROOT,
    service = require(root + "/lib/merchant-customers.js");
  const customers = container.resolve(Modules.CUSTOMER),
    orders = container.resolve(Modules.ORDER),
    db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION),
    actor = "user_customerSynthetic";
  const registered = await customers.createCustomers({
    email: "shared-customer@example.test",
    first_name: "ÇİLEK_100%\\",
    last_name: "عميل <img src=x>",
    company_name: "X".repeat(300),
    has_account: true,
    metadata: { secret: "NEVER_RENDER_CUSTOMER_PRIVATE" },
  });
  const guest = await customers.createCustomers({
    email: "shared-customer@example.test",
    first_name: "Guest duplicate email",
    has_account: false,
  });
  const addresses = Array.from({ length: 26 }, (_, i) => ({
    customer_id: registered.id,
    address_name: "Address " + String(i).padStart(2, "0"),
    first_name: "Synthetic",
    address_1: "Synthetic street " + i,
    city: "Istanbul",
    country_code: "tr",
    is_default_shipping: i === 0,
    is_default_billing: i === 0,
    metadata: { secret: "NEVER_RENDER_ADDRESS_PRIVATE" },
  }));
  await customers.createCustomerAddresses(addresses);
  await customers.createCustomerAddresses({
    customer_id: guest.id,
    address_name: "OTHER_CUSTOMER_ADDRESS",
    city: "Other",
    country_code: "tr",
  });
  await customers.createCustomers(
    Array.from({ length: 26 }, (_, i) => ({
      email: `directory-${i}@example.test`,
      first_name: "Directory fixture " + i,
    })),
  );
  const orderInput = (id) => ({
    customer_id: id,
    email: "shared-customer@example.test",
    currency_code: "usd",
    no_notification: true,
    items: [
      {
        title: "Synthetic customer fixture",
        quantity: 1,
        unit_price: "10.01",
        is_tax_inclusive: false,
      },
    ],
    metadata: { secret: "NEVER_RENDER_ORDER_PRIVATE" },
  });
  const linked = await orders.createOrders(
    Array.from({ length: 21 }, (_, i) => ({
      ...orderInput(registered.id),
      currency_code: i === 20 ? "try" : "usd",
    })),
  );
  const other = await orders.createOrders(orderInput(guest.id));
  const orphan = await orders.createOrders({
    ...orderInput(undefined),
    customer_id: undefined,
  });
  const draft = await orders.createOrders({
    ...orderInput(registered.id),
    is_draft_order: true,
    status: "draft",
  });
  const deleted = await customers.createCustomers({
    email: "deleted-customer@example.test",
  });
  await customers.softDeleteCustomers([deleted.id]);
  const before = await db("customer").where({ id: registered.id }).first();
  const list = await service.listMerchantCustomers(container, actor, {});
  assert.equal(list.customers.length, 25);
  assert.ok(list.count >= 28);
  const next = await service.listMerchantCustomers(container, actor, {
    offset: "25",
  });
  assert.ok(
    !next.customers.some((c) => list.customers.some((a) => a.id === c.id)),
  );
  const literal = await service.listMerchantCustomers(container, actor, {
    q: "çilek_100%\\",
    account: "registered",
  });
  assert.equal(literal.count, 1);
  assert.equal(literal.customers[0].id, registered.id);
  assert.equal([...literal.customers[0].company_name].length, 200);
  assert.equal(literal.customers[0].display_shortened, true);
  const guests = await service.listMerchantCustomers(container, actor, {
    q: "shared-customer@example.test",
    account: "guest",
  });
  assert.equal(guests.count, 1);
  assert.equal(guests.customers[0].id, guest.id);
  const detail = await service.readMerchantCustomer(
    container,
    actor,
    registered.id,
    {},
  );
  assert.equal(detail.addresses.count, 26);
  assert.equal(detail.addresses.items.length, 25);
  assert.equal(detail.orders.count, 21);
  assert.equal(detail.orders.items.length, 20);
  assert.ok(
    detail.orders.items.every((o) => linked.some((a) => a.id === o.id)),
  );
  assert.ok(
    !detail.orders.items.some((o) =>
      [other.id, orphan.id, draft.id].includes(o.id),
    ),
  );
  assert.equal(detail.orders.items[0].accounting.current_order_total, "10.01");
  assert.equal(detail.orders.items[0].accounting.paid_total, "0");
  const second = await service.readMerchantCustomer(
    container,
    actor,
    registered.id,
    { address_offset: "25", order_offset: "20" },
  );
  assert.equal(second.addresses.items.length, 1);
  assert.equal(second.orders.items.length, 1);
  assert.deepEqual(
    [
      ...new Set(
        [...detail.orders.items, ...second.orders.items].map(
          (o) => o.currency_code,
        ),
      ),
    ].sort(),
    ["try", "usd"],
  );
  assert.ok(
    !detail.addresses.items.some((a) => a.id === second.addresses.items[0].id),
  );
  // Corrupt/duplicate summaries must not duplicate a customer order across page boundaries.
  const summary = await db("order_summary")
    .where({ order_id: linked[0].id })
    .first();
  const duplicateId = "ordsum_customerDuplicate";
  await db("order_summary").insert({ ...summary, id: duplicateId });
  try {
    const p1 = await service.readMerchantCustomer(
        container,
        actor,
        registered.id,
        {},
      ),
      p2 = await service.readMerchantCustomer(container, actor, registered.id, {
        order_offset: "20",
      });
    const rows = [...p1.orders.items, ...p2.orders.items];
    assert.equal(rows.length, 21);
    assert.equal(new Set(rows.map((r) => r.id)).size, 21);
    assert.equal(rows.find((r) => r.id === linked[0].id).accounting, null);
  } finally {
    await db("order_summary").where({ id: duplicateId }).delete();
  }
  const guestDetail = await service.readMerchantCustomer(
    container,
    actor,
    guest.id,
    {},
  );
  assert.equal(guestDetail.orders.count, 1);
  assert.equal(guestDetail.orders.items[0].id, other.id);
  assert.equal(
    guestDetail.addresses.items[0].address_name,
    "OTHER_CUSTOMER_ADDRESS",
  );
  await assert.rejects(
    service.readMerchantCustomer(container, actor, deleted.id, {}),
  );
  assert.equal(
    (
      await service.listMerchantCustomers(container, actor, {
        q: "deleted-customer@example.test",
      })
    ).count,
    0,
  );
  const text = JSON.stringify({ list, detail, second });
  for (const secret of [
    "NEVER_RENDER_CUSTOMER_PRIVATE",
    "NEVER_RENDER_ADDRESS_PRIVATE",
    "NEVER_RENDER_ORDER_PRIVATE",
    "OTHER_CUSTOMER_ADDRESS",
    "metadata",
    "auth_identity",
  ])
    assert.ok(!text.includes(secret), secret);
  assert.deepEqual(
    await db("customer").where({ id: registered.id }).first(),
    before,
  );
  const res = {
    headers: {},
    statusCode: 200,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(n) {
      this.statusCode = n;
      return this;
    },
    json(v) {
      this.body = v;
      return this;
    },
  };
  await require(root + "/api/admin/merchant-customers/[id]/route.js").GET(
    {
      scope: container,
      auth_context: { actor_type: "user", actor_id: actor },
      params: { id: registered.id },
      query: {},
    },
    res,
  );
  assert.equal(res.statusCode, 200);
  assert.equal(res.headers["Cache-Control"], "private, no-store");
  assert.equal(res.headers["Referrer-Policy"], "no-referrer");
  console.log(
    "Native merchant customer reads PASS: real native customers/addresses/orders; literal Turkish search, pagination, guest/account duplicate email isolation, customer-ID-only order scope, draft/deleted exclusions, projection limits/secret exclusion, exact accounting and unchanged native profile",
  );
};
