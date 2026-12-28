const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const backend = createRequire(resolve("apps/backend/package.json"));
const {
  projectSaudiNativeInvoice: invoice,
  projectSaudiNativeCredit: credit,
  saudiOrderDocumentConfiguration: configuration,
  SaudiSourceReview,
} = backend("./.medusa/server/src/lib/fiscal/native-order-documents.js");
const copy = (v) => structuredClone(v);
function source() {
  return {
    schema: 1,
    order: {
      id: "order_synthetic",
      version: 1,
      currency_code: "sar",
      is_draft_order: false,
    },
    payment: {
      id: "pay_synthetic",
      payment_session_id: "payses_synthetic",
      payment_collection_id: "paycol_synthetic",
      provider_id: "pp_moyasar_moyasar",
      currency_code: "sar",
      amount: "34.50",
      captured_at: "2026-12-01T00:00:00.000Z",
    },
    collection: {
      id: "paycol_synthetic",
      currency_code: "sar",
      status: "completed",
      amount: "34.50",
      authorized_amount: "34.50",
      captured_amount: "34.50",
    },
    pin: {
      installation_id: "native-test",
      environment: "test",
      session_id: "payses_synthetic",
      gateway: "moyasar",
      currency: "sar",
      amount_minor: "3450",
    },
    payment_count: 1,
    collection_orders: 1,
    links: [
      {
        order_id: "order_synthetic",
        payment_collection_id: "paycol_synthetic",
      },
    ],
    captures: [
      { id: "capt_synthetic", payment_id: "pay_synthetic", amount: "34.50" },
    ],
    capture_transactions: [
      {
        reference: "capture",
        reference_id: "capt_synthetic",
        order_id: "order_synthetic",
        currency_code: "sar",
        version: 1,
        amount: "34.50",
      },
    ],
    shipping_address: { country_code: "sa" },
    billing_address: null,
    credit_lines: [],
    summary: { original_order_total: "34.50", paid_total: "34.50" },
    lines: [
      {
        id: "ordli_synthetic",
        title: "Synthetic product",
        quantity: 3,
        unit_price: "10",
        is_tax_inclusive: false,
        tax_lines: [{ rate: 15 }],
        adjustments: [],
      },
    ],
    shipping: [],
  };
}
function refund(amount = "11.50", quantity = 1) {
  return {
    schema: 1,
    refund: {
      id: "ref_mpfr_synthetic",
      payment_id: "pay_synthetic",
      amount,
      status: "succeeded",
      created_at: "2026-12-02T00:00:00.000Z",
    },
    transaction: {
      order_id: "order_synthetic",
      reference: "refund",
      reference_id: "ref_mpfr_synthetic",
      amount: "-" + amount,
      currency_code: "sar",
      version: 1,
    },
    partial: {
      order_id: "order_synthetic",
      amount,
      shipping_amount: "0",
      items: [
        {
          line_item_id: "ordli_synthetic",
          quantity,
          amount_minor: String(Math.round(Number(amount) * 100)),
        },
      ],
      effect: { id: "ref_mpfr_synthetic", amount },
    },
  };
}
const project = (s) => invoice(s, "native-test", "test");
test("configuration is explicit, disabled by default, and never promotes test to production", () => {
  assert.equal(configuration({}), null);
  assert.throws(() => configuration({ SAUDI_ORDER_DOCUMENTS_ENABLED: "true" }));
  const env = {
    SAUDI_ORDER_DOCUMENTS_ENABLED: "true",
    PAYMENT_INSTALLATION_ID: "native-test",
    SAUDI_ORDER_DOCUMENTS_ENVIRONMENT: "test",
    SAUDI_ORDER_DOCUMENTS_START_AT: "2026-12-01T00:00:00.000Z",
  };
  assert.equal(configuration(env).environment, "test");
  for (const patch of [
    { SAUDI_ORDER_DOCUMENTS_START_AT: "2026-02-30T00:00:00.000Z" },
    { SAUDI_ORDER_DOCUMENTS_ENVIRONMENT: "live" },
    { PAYMENT_INSTALLATION_ID: "" },
    { SAUDI_ORDER_DOCUMENTS_ENABLED: "yes" },
  ])
    assert.throws(() => configuration({ ...env, ...patch }));
  assert.throws(
    () => invoice(source(), "native-test", "production"),
    SaudiSourceReview,
  );
});
test("native capture becomes a source document, never an issued legal invoice", () => {
  const d = project(source());
  assert.equal(d.purpose, "native_order_document_source_not_issued");
  assert.equal(d.gross_minor, "3450");
  assert.equal(d.net_minor, "3000");
  assert.equal(d.tax_minor, "450");
  assert.equal(d.components[0].quantity, 3);
  for (const key of [
    "uuid",
    "icv",
    "invoice_number",
    "signature",
    "authority_status",
  ])
    assert.equal(d[key], undefined);
});
test("capture requires matching original amount, native transaction, pin, currency and market", () => {
  const changes = [
    (s) => (s.payment.amount = "1"),
    (s) => (s.payment.raw_amount = { value: "34.51" }),
    (s) => (s.pin.environment = "live"),
    (s) => (s.pin.installation_id = "other"),
    (s) => (s.pin.amount_minor = "3451"),
    (s) => (s.capture_transactions[0].amount = "34.49"),
    (s) => (s.capture_transactions[0].version = 2),
    (s) => (s.captures[0].deleted_at = "2026-12-01"),
    (s) => (s.collection.status = "authorized"),
    (s) => (s.payment_count = 2),
    (s) => (s.collection_orders = 2),
    (s) => (s.shipping_address.country_code = "tr"),
    (s) => (s.summary.original_order_total = "35"),
    (s) => (s.lines[0].tax_lines = []),
    (s) => (s.lines[0].quantity = "1.5"),
    (s) => s.credit_lines.push({ amount: 1 }),
    (s) => (s.order.version = 2),
    (s) => (s.lines[0].raw_unit_price = { value: "10.01" }),
  ];
  for (const mutate of changes) {
    const s = source();
    mutate(s);
    assert.throws(() => project(s), SaudiSourceReview);
  }
});
test("discount and shipping are original paid components with VAT attribution", () => {
  const s = source();
  s.lines[0].adjustments = [{ amount: "5", is_tax_inclusive: false }];
  s.shipping = [
    {
      title: "Delivery",
      amount: "5",
      is_tax_inclusive: false,
      tax_lines: [{ rate: 15 }],
      adjustments: [],
    },
  ];
  const d = project(s);
  assert.equal(d.gross_minor, "3450");
  assert.equal(d.net_minor, "3000");
  assert.equal(d.tax_minor, "450");
  assert.equal(
    d.components.find((c) => c.id === "shipping").gross_minor,
    "575",
  );
});
test("partial refunds preserve original invoice link and exhaust original gross/net/tax once", () => {
  const original = project(source()),
    history = [];
  for (let i = 0; i < 3; i++) {
    const r = refund();
    r.refund.id =
      r.transaction.reference_id =
      r.partial.effect.id =
        "ref_mpfr_" + i;
    const c = credit(r, original, "sod_original", history);
    assert.equal(c.original_id, "sod_original");
    assert.equal(c.net_minor, "1000");
    assert.equal(c.tax_minor, "150");
    history.push(c);
  }
  assert.equal(
    history.reduce((n, c) => n + BigInt(c.gross_minor), 0n),
    3450n,
  );
  assert.throws(
    () => credit(refund(), original, "sod_original", history),
    SaudiSourceReview,
  );
  const duplicate = refund();
  duplicate.refund.id =
    duplicate.transaction.reference_id =
    duplicate.partial.effect.id =
      history[0].refund_id;
  assert.throws(
    () => credit(duplicate, original, "sod_original", [history[0]]),
    SaudiSourceReview,
  );
});
test("refund cannot fabricate paid quantities, tax amounts, pending success or shipping reimbursement", () => {
  const original = project(source());
  for (const mutate of [
    (r) => (r.refund.status = "pending"),
    (r) => (r.transaction.amount = "11.50"),
    (r) => (r.refund.payment_id = "pay_other"),
    (r) => (r.partial.items[0].amount_minor = "1151"),
    (r) => (r.partial.items[0].amount_minor = "-1"),
    (r) => (r.partial.items[0].amount_minor = "1e3"),
    (r) => (r.partial.items[0].quantity = 4),
    (r) => (r.partial.shipping_amount = "1"),
    (r) => (r.partial.effect.id = "ref_wrong"),
    (r) => (r.partial = null),
  ]) {
    const r = refund();
    mutate(r);
    assert.throws(
      () => credit(r, original, "sod_original", []),
      SaudiSourceReview,
    );
  }
});
test("full refund references original and reverses all VAT, not a newly calculated rate", () => {
  const original = project(source()),
    r = refund("34.50", 3);
  r.full_refund = { ...r.partial, kind: "refund" };
  delete r.partial;
  const d = credit(r, original, "sod_original", []);
  assert.equal(d.gross_minor, original.gross_minor);
  assert.equal(d.net_minor, original.net_minor);
  assert.equal(d.tax_minor, original.tax_minor);
});
test("cumulative prefix allocation recovers final VAT penny without exceeding original", () => {
  const original = copy(project(source()));
  Object.assign(original, {
    gross_minor: "100",
    net_minor: "87",
    tax_minor: "13",
  });
  Object.assign(original.components[0], {
    gross_minor: "100",
    net_minor: "87",
    tax_minor: "13",
  });
  const previous = [];
  for (let i = 0; i < 3; i++) {
    const r = refund(i === 2 ? "0.34" : "0.33");
    r.refund.id =
      r.transaction.reference_id =
      r.partial.effect.id =
        "ref_penny_" + i;
    previous.push(credit(r, original, "sod_original", previous));
  }
  assert.equal(
    previous.reduce((n, c) => n + BigInt(c.net_minor), 0n),
    87n,
  );
  assert.equal(
    previous.reduce((n, c) => n + BigInt(c.tax_minor), 0n),
    13n,
  );
});

test("live-pinned production projection stays an unissued source and cannot be read as test", () => {
  const s = source();
  s.pin.environment = "live";
  const d = invoice(s, "native-test", "production");
  assert.equal(d.purpose, "native_order_document_source_not_issued");
  assert.equal(d.gross_minor, "3450");
  assert.throws(() => project(s), SaudiSourceReview);
});

test("fractional component cents use stable original largest-remainder attribution", () => {
  const s = source();
  s.lines = ["b", "a"].map((key) => ({
    id: "ordli_" + key,
    title: key,
    quantity: 1,
    unit_price: "0.005",
    is_tax_inclusive: true,
    tax_lines: [{ rate: 15 }],
    adjustments: [],
  }));
  s.payment.amount =
    s.collection.amount =
    s.collection.authorized_amount =
    s.collection.captured_amount =
    s.captures[0].amount =
    s.capture_transactions[0].amount =
    s.summary.original_order_total =
    s.summary.paid_total =
      "0.01";
  s.pin.amount_minor = "1";
  const d = project(s);
  assert.equal(d.gross_minor, "1");
  assert.equal(
    d.components.find((c) => c.id === "item:ordli_a").gross_minor,
    "1",
  );
  assert.equal(
    d.components.find((c) => c.id === "item:ordli_b").gross_minor,
    "0",
  );
  const reversed = copy(s);
  reversed.lines.reverse();
  assert.deepEqual(project(reversed).components, d.components);
});
