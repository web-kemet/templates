// Disposable schema only. Native customer workflows; no account provisioning/provider I/O.
const assert = require("node:assert/strict");
const {
  Modules,
  ContainerRegistrationKeys,
} = require("@medusajs/framework/utils");
exports.default = async function ({ container }) {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  assert.equal(process.env.CHECKOUT_NATIVE_PROBE_DIR, process.cwd());
  const service = require(
      process.env.CHECKOUT_MERCHANT_MODULE_ROOT +
        "/lib/merchant-customer-editor.js",
    ),
    actor = "user_editorFixture",
    customers = container.resolve(Modules.CUSTOMER),
    orders = container.resolve(Modules.ORDER),
    db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const customer = await customers.createCustomers({
    email: "editor-shared@example.test",
    first_name: "Original",
    last_name: "Customer",
    has_account: true,
    metadata: { secret: "KEEP_CUSTOMER_METADATA" },
  });
  const other = await customers.createCustomers({
    email: "editor-shared@example.test",
    has_account: false,
  });
  const originalAddress = await customers.createCustomerAddresses({
    customer_id: customer.id,
    address_name: "Default",
    first_name: "Original",
    address_1: "Historical street",
    city: "Istanbul",
    country_code: "tr",
    is_default_shipping: true,
    is_default_billing: true,
    metadata: { secret: "KEEP_ADDRESS_METADATA" },
  });
  const otherAddress = await customers.createCustomerAddresses({
    customer_id: other.id,
    address_name: "OTHER_CUSTOMER",
    address_1: "Other",
  });
  const order = await orders.createOrders({
    customer_id: customer.id,
    email: customer.email,
    currency_code: "usd",
    no_notification: true,
    shipping_address: {
      first_name: "Original",
      address_1: "Historical street",
      city: "Istanbul",
      country_code: "tr",
    },
    items: [{ title: "Editor fixture", quantity: 1, unit_price: "10.01" }],
  });
  const state = () => service.readCustomerEditor(container, actor, customer.id);
  let current = await state();
  assert.ok(current.countries.includes("tr"));
  assert.ok(!JSON.stringify(current).includes("KEEP_"));
  assert.equal(current.addresses.length, 1);
  const profile = (revision = current.revision) => ({
    operation: "profile",
    revision,
    confirm: true,
    first_name: "Çağrı ıİşğçöü",
    last_name: "Şen",
    company_name: "Özgün şirket",
    phone: "+90 555 000 0000",
  });
  await service.writeCustomerEditor(container, actor, customer.id, profile());
  await assert.rejects(
    service.writeCustomerEditor(container, actor, customer.id, profile()),
    (e) => e.status === 409,
  );
  const persisted = await customers.retrieveCustomer(customer.id);
  assert.equal(persisted.first_name, "Çağrı ıİşğçöü");
  assert.equal(persisted.email, customer.email);
  assert.equal(persisted.has_account, true);
  assert.equal(persisted.metadata.secret, "KEEP_CUSTOMER_METADATA");
  assert.equal((await customers.retrieveCustomer(other.id)).first_name, null);
  current = await state();
  const address = {
    address_name: "Yeni adres",
    first_name: "Çağrı",
    last_name: "Şen",
    company: "",
    address_1: "İstiklal Caddesi",
    address_2: "",
    city: "İstanbul",
    province: "",
    postal_code: "34000",
    country_code: "TR",
    phone: "+90 555",
  };
  const created = await service.writeCustomerEditor(
    container,
    actor,
    customer.id,
    {
      operation: "address_create",
      revision: current.revision,
      confirm: true,
      ...address,
    },
  );
  await assert.rejects(
    service.writeCustomerEditor(container, actor, customer.id, {
      operation: "address_create",
      revision: current.revision,
      confirm: true,
      ...address,
    }),
    (e) => e.status === 409,
  );
  current = await state();
  assert.equal(current.addresses.length, 2);
  const saved = await customers.retrieveCustomerAddress(created.address_id);
  assert.equal(saved.country_code, "tr");
  assert.equal(saved.is_default_shipping, false);
  assert.equal(saved.is_default_billing, false);
  await assert.rejects(
    service.writeCustomerEditor(container, actor, customer.id, {
      operation: "address_update",
      address_id: otherAddress.id,
      revision: current.revision,
      confirm: true,
      ...address,
    }),
    (e) => e.status === 404,
  );
  await assert.rejects(
    service.writeCustomerEditor(container, actor, customer.id, {
      operation: "address_delete",
      address_id: otherAddress.id,
      confirm_address_id: otherAddress.id,
      revision: current.revision,
      confirm: true,
    }),
    (e) => e.status === 404,
  );
  await assert.rejects(
    service.writeCustomerEditor(container, actor, customer.id, {
      operation: "address_update",
      address_id: originalAddress.id,
      revision: current.revision,
      confirm: true,
      ...address,
      country_code: "zz",
    }),
    (e) => e.status === 400,
  );
  await service.writeCustomerEditor(container, actor, customer.id, {
    operation: "address_update",
    address_id: originalAddress.id,
    revision: current.revision,
    confirm: true,
    ...address,
    address_name: "Edited default",
  });
  const defaultAddress = await customers.retrieveCustomerAddress(
    originalAddress.id,
  );
  assert.equal(defaultAddress.is_default_shipping, true);
  assert.equal(defaultAddress.is_default_billing, true);
  assert.equal(defaultAddress.metadata.secret, "KEEP_ADDRESS_METADATA");
  const historic = await orders.retrieveOrder(order.id, {
    relations: ["shipping_address"],
  });
  assert.equal(historic.shipping_address.address_1, "Historical street");
  assert.equal(historic.customer_id, customer.id);
  current = await state();
  await service.writeCustomerEditor(container, actor, customer.id, {
    operation: "address_delete",
    address_id: originalAddress.id,
    confirm_address_id: originalAddress.id,
    revision: current.revision,
    confirm: true,
  });
  current = await state();
  assert.equal(current.addresses.length, 1);
  assert.equal(current.addresses[0].is_default_shipping, false);
  assert.equal(
    (await customers.retrieveCustomerAddress(otherAddress.id)).address_name,
    "OTHER_CUSTOMER",
  );
  const many = await customers.createCustomerAddresses(
    Array.from({ length: 99 }, (_, i) => ({
      customer_id: customer.id,
      address_name: "Boundary " + i,
      address_1: "Street",
      first_name: "Fixture",
      city: "Istanbul",
      country_code: "tr",
    })),
  );
  current = await state();
  assert.equal(current.addresses.length, 100);
  await assert.rejects(
    service.writeCustomerEditor(container, actor, customer.id, {
      operation: "address_create",
      revision: current.revision,
      confirm: true,
      ...address,
    }),
    (e) => e.status === 422,
  );
  await customers.createCustomerAddresses({
    customer_id: customer.id,
    address_name: "External overflow",
  });
  await assert.rejects(state(), (e) => e.status === 422);
  // Never seed an edit form from clipped/cleaned display projections.
  const long = await customers.createCustomers({
    first_name: "X".repeat(201),
    email: "editor-long@example.test",
  });
  const longState = await service.readCustomerEditor(container, actor, long.id);
  assert.equal(longState.customer.can_edit, false);
  await assert.rejects(
    service.writeCustomerEditor(
      container,
      actor,
      long.id,
      profile(longState.revision),
    ),
    (e) => e.status === 422,
  );
  console.log(
    "Native customer editor PASS: profile/address create/edit/delete, stale/duplicate/foreign-address rejection, country/cap/projection guards; email/account/metadata/default flags and historical order addresses preserved; default deletion does not invent a replacement.",
  );
};
