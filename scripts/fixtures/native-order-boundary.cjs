// Copied into a fresh scratch Medusa project by test-checkout-native-schema.mjs ONLY.
// This fixture creates synthetic native orders; never run against an existing database.
const assert = require("node:assert/strict");
const { writeFile } = require("node:fs/promises");
const { resolve } = require("node:path");
const {
  Modules,
  ContainerRegistrationKeys,
} = require("@medusajs/framework/utils");
exports.default = async function probe({ container }) {
  const url = new URL(process.env.DATABASE_URL || "invalid:");
  assert.equal(process.env.CHECKOUT_NATIVE_PROBE_DIR, process.cwd());
  assert.match(
    process.cwd(),
    /[/\\]\.local[/\\]checkout-native-schema-[^/\\]+[/\\]project$/,
  );
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.username, "schema_test");
  assert.equal(url.pathname, "/postgres");
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const {
    rows: [who],
  } = await db.raw(
    "select current_user as actor, current_database() as database",
  );
  assert.deepEqual(who, { actor: "schema_test", database: "postgres" });
  const nativeStripeCheckout = await require("./native-stripe-checkout.cjs")({
    container,
    db,
  });
  const nativeMoyasarCheckout = await require("./native-moyasar-checkout.cjs")({
    container,
    db,
  });
  const nativeIyzicoCheckout = await require("./native-iyzico-checkout.cjs")({
    container,
    db,
  });
  const nativeIyzicoHandoff = await require("./native-iyzico-handoff.cjs")({
    container,
    db,
  });
  const service = container.resolve(Modules.ORDER);
  const metadata = { synthetic_boundary_attempt: "native_order_probe" };
  const input = () => ({
    currency_code: "usd",
    no_notification: true,
    metadata: { ...metadata },
    items: [
      {
        title: "Synthetic boundary fixture",
        quantity: 1,
        unit_price: "10.01",
        is_tax_inclusive: false,
      },
    ],
  });
  const one = await service.createOrders(input());
  const two = await service.createOrders(input());
  assert.notEqual(one.id, two.id);
  // Read actual native accounting; no provider I/O or order mutation.
  const reportService = require(
    process.env.CHECKOUT_MERCHANT_MODULE_ROOT + "/lib/merchant-reports.js",
  );
  const accountingCsv = (
    await reportService.orderAccountingReport(container, { format: "csv" })
  ).toString("utf8");
  assert.ok(accountingCsv.includes(one.id));
  assert.ok(accountingCsv.includes(two.id));
  assert.ok(accountingCsv.includes('"10.01"'));
  assert.ok(accountingCsv.includes("order-accounting-v1"));
  const emptyAccounting = (
    await reportService.orderAccountingReport(container, {
      format: "csv",
      from: "1900-01-01",
      to: "1900-01-01",
    })
  ).toString("utf8");
  assert.ok(!emptyAccounting.includes(one.id));
  const nativeReportXlsx = await reportService.orderAccountingReport(
    container,
    { format: "xlsx" },
  );
  assert.ok(nativeReportXlsx.length > 0);

  const created = (await db("order").where({ id: one.id }).first()).created_at;
  const localDay = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(created);
  const localAccounting = (
    await reportService.orderAccountingReport(container, {
      format: "csv",
      from: localDay,
      to: localDay,
      timezone: "Europe/Istanbul",
      preset: "custom",
    })
  ).toString("utf8");
  assert.ok(localAccounting.includes(one.id));
  assert.ok(localAccounting.includes("Europe/Istanbul"));
  assert.ok(localAccounting.includes("end_exclusive_utc"));

  console.log(
    "Native order accounting reports PASS: real summaries, exact money, CSV/XLSX, empty UTC range; no customer PII requested",
  );

  await require("./native-report-jobs.cjs")({ container, db, orderId: one.id });
  const repeated = await db("order").whereRaw(
    "metadata->>'synthetic_boundary_attempt' = ?",
    ["native_order_probe"],
  );
  assert.equal(repeated.length, 2);
  const counts = async () =>
    Object.fromEntries(
      await Promise.all(
        [
          "order",
          "order_address",
          "order_summary",
          "order_line_item",
          "order_item",
          "order_line_item_tax_line",
          "order_line_item_adjustment",
          "order_shipping",
          "order_shipping_method",
          "order_shipping_method_tax_line",
          "order_shipping_method_adjustment",
          "order_credit_line",
        ].map(async (table) => [
          table,
          Number((await db(table).count("* as n").first()).n),
        ]),
      ),
    );
  const before = await counts();
  // Scratch-only fault injection: prove order inserts occurred before a late item-association
  // failure, using nontransactional sequence evidence. These are NOT application guards.
  await db.raw(`create sequence probe_order_insert_count; create sequence probe_line_fault_count;
    create function probe_order_insert() returns trigger language plpgsql as $$ begin perform nextval('probe_order_insert_count'); return NEW; end $$;
    create trigger probe_order_insert before insert on "order" for each row execute function probe_order_insert();
    create function probe_line_fault() returns trigger language plpgsql as $$ begin perform nextval('probe_line_fault_count'); raise exception 'Injected native order item fault'; end $$;
    create trigger probe_line_fault before insert on order_item for each row execute function probe_line_fault();`);
  try {
    await assert.rejects(
      service.createOrders([
        {
          ...input(),
          metadata: { synthetic_boundary_attempt: "rolled_back_valid" },
          shipping_address: {
            first_name: "Synthetic",
            last_name: "Fixture",
            address_1: "Synthetic test only",
            city: "Fixture",
            country_code: "us",
          },
        },
        {
          ...input(),
          metadata: { synthetic_boundary_attempt: "rolled_back_invalid" },
          items: [
            {
              title: "Deliberate injected item fault",
              quantity: 1,
              unit_price: "10.01",
            },
          ],
        },
      ]),
      (error) => /Injected native order item fault/.test(error.message),
    );
    const {
      rows: [orders],
    } = await db.raw(
      "select last_value::text, is_called from probe_order_insert_count",
    );
    const {
      rows: [fault],
    } = await db.raw(
      "select last_value::text, is_called from probe_line_fault_count",
    );
    assert.equal(orders.is_called, true);
    assert.ok(Number(orders.last_value) >= 2);
    assert.equal(fault.is_called, true);
  } finally {
    await db.raw(`drop trigger probe_line_fault on order_item; drop trigger probe_order_insert on "order";
      drop function probe_line_fault(); drop function probe_order_insert(); drop sequence probe_order_insert_count; drop sequence probe_line_fault_count;`);
  }
  assert.deepEqual(await counts(), before);
  assert.equal(
    (
      await db("order").whereRaw(
        "metadata->>'synthetic_boundary_attempt' like 'rolled_back_%'",
      )
    ).length,
    0,
  );
  const admissionPrototype = await require("./native-order-admission.cjs")({
    db,
    service,
    input,
    counts,
    referenceOrderId: one.id,
  });
  const cartFreeze = await require("./native-cart-freeze.cjs")({
    db,
    service: container.resolve(Modules.CART),
    payment: container.resolve(Modules.PAYMENT),
    orderService: service,
  });
  const integratedAdmission =
    await require("./native-admission-integration.cjs")({ container, db });
  await writeFile(
    resolve(process.cwd(), "native-order-result.json"),
    JSON.stringify(
      {
        real_order_module_invoked: true,
        native_stripe_checkout: nativeStripeCheckout,
        native_moyasar_checkout: nativeMoyasarCheckout,
        native_iyzico_checkout: nativeIyzicoCheckout,
        native_iyzico_owned_handoff: nativeIyzicoHandoff,
        admission_prototype: admissionPrototype,
        cart_freeze_prototype: cartFreeze,
        integrated_admission_reservation: integratedAdmission,
        repeated_correlation_metadata_created_distinct_orders: true,
        failed_batch_left_no_order_address_summary_or_item_rows: true,
        late_fault_after_two_order_insert_attempts: true,
        activation_allowed: false,
      },
      null,
      2,
    ) + "\n",
    { mode: 0o600 },
  );
};
