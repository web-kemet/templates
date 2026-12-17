// Scratch-only: derive quote evidence from a frozen native cart, NOT a reference order.
// Scratch deferred constraints enforce content/total before commit; no production activation.
const assert = require("node:assert/strict");
module.exports = async function cartOrderQuote({
  db,
  cartService,
  orderService,
}) {
  const {
    checkoutOrderQuote,
    checkoutOrderQuoteHash,
    assertCheckoutOrderQuoteMatches,
  } = require(process.env.CHECKOUT_ORDER_QUOTE_MODULE);
  const cart = await cartService.createCarts({
    currency_code: "usd",
    email: "cart-quote-synthetic@example.test",
    locale: "en",
    shipping_address: {
      first_name: "Synthetic",
      last_name: "Quote",
      address_1: "Test only",
      country_code: "us",
    },
    items: [
      {
        title: "Frozen quote item",
        quantity: 2,
        unit_price: "10",
        variant_id: "variant_synthetic",
        product_id: "prod_synthetic",
        variant_option_values: { Size: "Fixture" },
        metadata: { fixture: true },
      },
    ],
  });
  const line = await db("cart_line_item").where({ cart_id: cart.id }).first();
  const raw = (value) => JSON.stringify({ value, precision: 20 });
  await db("cart_line_item_tax_line").insert({
    id: "cart_quote_tax",
    item_id: line.id,
    code: "fixture-tax",
    rate: 10,
  });
  await db("cart_line_item_adjustment").insert({
    id: "cart_quote_discount",
    item_id: line.id,
    code: "fixture-discount",
    amount: "2",
    raw_amount: raw("2"),
  });
  await db("cart_shipping_method").insert({
    id: "cart_quote_shipping",
    cart_id: cart.id,
    name: "Fixture shipping",
    amount: "2",
    raw_amount: raw("2"),
  });
  await db("cart_shipping_method_tax_line").insert({
    id: "cart_quote_shipping_tax",
    shipping_method_id: "cart_quote_shipping",
    code: "fixture-shipping-tax",
    rate: 10,
  });
  await db("cart_shipping_method_adjustment").insert({
    id: "cart_quote_shipping_discount",
    shipping_method_id: "cart_quote_shipping",
    code: "fixture-shipping-discount",
    amount: "1",
    raw_amount: raw("1"),
  });
  await db("credit_line").insert({
    id: "cart_quote_credit",
    cart_id: cart.id,
    amount: "0.1",
    raw_amount: raw("0.1"),
    reference: "fixture-credit",
  });
  await db.raw(
    "insert into probe_cart_freeze select id,probe_cart_projection(id) from cart where id=?",
    [cart.id],
  );
  const relations = [
    "shipping_address",
    "billing_address",
    "items",
    "items.tax_lines",
    "items.adjustments",
    "shipping_methods",
    "shipping_methods.tax_lines",
    "shipping_methods.adjustments",
    "credit_lines",
  ];
  const frozen = JSON.parse(
    JSON.stringify(await cartService.retrieveCart(cart.id, { relations })),
  );
  const { captureNativeCartQuote } = require(
    require("node:path").resolve(
      require("node:path").dirname(process.env.CHECKOUT_ORDER_QUOTE_MODULE),
      "capture-native-cart.js",
    ),
  );
  const captured = await db.transaction(async (trx) => {
    await trx.raw("set local lock_timeout='1s'");
    const result = await captureNativeCartQuote(trx, cart.id);
    assert.equal(result.quote_hash, checkoutOrderQuoteHash(frozen));
    assert.deepEqual(result.quote, checkoutOrderQuote(frozen));
    await assert.rejects(
      db.transaction(async (writer) => {
        await writer.raw("set local lock_timeout='100ms'");
        await writer("cart_line_item")
          .where({ id: line.id })
          .update({ quantity: 3 });
      }),
      (e) => e.code === "55P03",
    );
    // A child INSERT must also wait; parent-row locking alone cannot prove this.
    await assert.rejects(
      db.transaction(async (writer) => {
        await writer.raw("set local lock_timeout='100ms'");
        await writer("cart_line_item_tax_line").insert({
          id: "blocked-capture-tax",
          item_id: line.id,
          code: "blocked",
          rate: 1,
        });
      }),
      (e) => e.code === "55P03",
    );
    return result;
  });
  assert.equal(captured.cart.id, cart.id);
  await assert.rejects(
    db.transaction((trx) => captureNativeCartQuote(trx, "cart_missing")),
    /Native cart evidence unavailable/,
  );
  await assert.rejects(
    captureNativeCartQuote(db, cart.id),
    /Native cart evidence unavailable/,
  );
  await assert.rejects(
    db.transaction(async (trx) => {
      await trx.raw("set transaction isolation level repeatable read");
      await captureNativeCartQuote(trx, cart.id);
    }),
    /Native cart evidence unavailable/,
  );
  // Explicit DTO allowlist: no catalog re-pricing, live relation enrichment, client totals,
  // native row identity forwarding or native private manager calls.
  const pick = (r, keys) => Object.fromEntries(keys.map((k) => [k, r[k]]));
  const taxes = (rows) =>
    rows.map((r) =>
      pick(r, [
        "description",
        "tax_rate_id",
        "code",
        "rate",
        "provider_id",
        "metadata",
        "data",
      ]),
    );
  const adjustments = (rows) =>
    rows.map((r) =>
      pick(r, [
        "code",
        "amount",
        "description",
        "promotion_id",
        "provider_id",
        "is_tax_inclusive",
      ]),
    );
  const address = (r) =>
    r
      ? pick(r, [
          "first_name",
          "last_name",
          "company",
          "address_1",
          "address_2",
          "city",
          "province",
          "postal_code",
          "country_code",
          "phone",
          "metadata",
        ])
      : null;
  const input = {
    ...pick(frozen, [
      "region_id",
      "customer_id",
      "sales_channel_id",
      "email",
      "currency_code",
      "locale",
    ]),
    no_notification: true,
    shipping_address: address(frozen.shipping_address),
    billing_address: address(frozen.billing_address),
    items: frozen.items.map((i) => ({
      ...pick(i, [
        "title",
        "subtitle",
        "thumbnail",
        "quantity",
        "unit_price",
        "compare_at_unit_price",
        "product_id",
        "product_title",
        "product_description",
        "product_subtitle",
        "product_type",
        "product_type_id",
        "product_collection",
        "product_handle",
        "variant_id",
        "variant_sku",
        "variant_barcode",
        "variant_title",
        "variant_option_values",
        "requires_shipping",
        "is_discountable",
        "is_giftcard",
        "is_tax_inclusive",
        "is_custom_price",
        "metadata",
      ]),
      tax_lines: taxes(i.tax_lines),
      adjustments: adjustments(i.adjustments),
    })),
    shipping_methods: frozen.shipping_methods.map((s) => ({
      ...pick(s, [
        "name",
        "description",
        "amount",
        "is_tax_inclusive",
        "shipping_option_id",
        "data",
        "metadata",
      ]),
      tax_lines: taxes(s.tax_lines),
      adjustments: adjustments(s.adjustments),
    })),
    credit_lines: frozen.credit_lines.map((c) =>
      pick(c, ["amount", "reference", "reference_id", "metadata"]),
    ),
  };
  const expected = checkoutOrderQuote(frozen);
  const guard = await require("./native-cart-order-admission.cjs")({
    db,
    cartId: cart.id,
    expected,
    input,
    orderService,
  });
  try {
    const guardedTables = [
      "order",
      "order_address",
      "order_summary",
      "order_item",
      "order_line_item",
      "order_line_item_tax_line",
      "order_line_item_adjustment",
      "order_shipping",
      "order_shipping_method",
      "order_shipping_method_tax_line",
      "order_shipping_method_adjustment",
      "order_credit_line",
    ];
    const counts = async () =>
      Object.fromEntries(
        await Promise.all(
          guardedTables.map(async (t) => [
            t,
            Number((await db(t).count("* as n").first()).n),
          ]),
        ),
      );
    const baseline = await counts();
    for (const change of [
      { items: input.items.map((i) => ({ ...i, quantity: 3 })) },
      {
        items: input.items.map((i) => ({ ...i, variant_id: "variant_wrong" })),
      },
      { email: "other@example.test" },
      {
        shipping_methods: input.shipping_methods.map((s) => ({
          ...s,
          amount: 3,
        })),
      },
      { credit_lines: [] },
      { items: input.items.map((i) => ({ ...i, tax_lines: [] })) },
      { items: input.items.map((i) => ({ ...i, adjustments: [] })) },
    ]) {
      await assert.rejects(guard.create(change), /Cart-derived quote mismatch/);
      assert.deepEqual(await counts(), baseline);
      assert.equal(
        (
          await db("probe_cq_admission")
            .where({ id: "cart_quote_admission" })
            .first()
        ).order_id,
        null,
      );
    }
    const outcomes = await Promise.allSettled([guard.create(), guard.create()]);
    assert.equal(outcomes.filter((o) => o.status === "fulfilled").length, 1);
    assert.equal(
      outcomes.filter(
        (o) =>
          o.status === "rejected" &&
          /Cart-derived admission unavailable/.test(String(o.reason)),
      ).length,
      1,
    );
    const order = JSON.parse(
      JSON.stringify(outcomes.find((o) => o.status === "fulfilled").value),
    );
    await assert.rejects(
      db("order_line_item")
        .where({ id: order.items[0].id })
        .update({ variant_id: "variant_wrong" }),
      /Cart-derived quote mismatch/,
    );
    const association = await db("order_item")
      .where({ order_id: order.id })
      .first();
    const shippingAssociation = await db("order_shipping")
      .where({ order_id: order.id })
      .first();
    for (const mutate of [
      () =>
        db("order_item").where({ id: association.id }).update({ quantity: 4 }),
      () =>
        db("order_line_item_tax_line")
          .where({ item_id: order.items[0].id })
          .update({ rate: 11 }),
      () =>
        db("order_line_item_adjustment")
          .where({ item_id: order.items[0].id })
          .delete(),
      () =>
        db("order_shipping_method")
          .where({ id: shippingAssociation.shipping_method_id })
          .update({ amount: 3 }),
      () =>
        db("order_shipping_method_tax_line")
          .where({ shipping_method_id: shippingAssociation.shipping_method_id })
          .delete(),
      () =>
        db("order_shipping_method_adjustment")
          .where({ shipping_method_id: shippingAssociation.shipping_method_id })
          .delete(),
      () => db("order_credit_line").where({ order_id: order.id }).delete(),
    ])
      await assert.rejects(
        mutate(),
        /Cart-derived (quote|raw amount) mismatch/,
      );
    await assert.rejects(
      db("order_line_item")
        .where({ id: order.items[0].id })
        .update({
          raw_unit_price: JSON.stringify({ value: "99", precision: 20 }),
        }),
      /Cart-derived raw amount mismatch/,
    );
    await assert.rejects(
      db("order_summary")
        .where({ order_id: order.id })
        .update({
          totals: db.raw(
            `jsonb_set(totals,'{current_order_total}','999'::jsonb)`,
          ),
        }),
      /Cart-derived (raw amount|summary) mismatch/,
    );
    await assert.rejects(
      db("probe_cq_admission")
        .where({ id: "cart_quote_admission" })
        .update({ expected: {} }),
      /evidence immutable/,
    );
    // Persist scratch diagnostics on failure only; no merchant/provider data exists here.
    try {
      assertCheckoutOrderQuoteMatches(frozen, order);
    } catch (error) {
      require("node:fs").writeFileSync(
        require("node:path").resolve(process.cwd(), "quote-difference.json"),
        JSON.stringify(
          { expected, actual: checkoutOrderQuote(order) },
          null,
          2,
        ),
      );
      throw error;
    }
    assert.equal(checkoutOrderQuoteHash(frozen), checkoutOrderQuoteHash(order));
    assert.notEqual(frozen.items[0].id, order.items[0].id);
    assert.equal(frozen.items[0].tax_lines.length, 1);
    assert.equal(frozen.items[0].adjustments.length, 1);
    assert.equal(frozen.shipping_methods[0].tax_lines.length, 1);
    assert.equal(frozen.shipping_methods[0].adjustments.length, 1);
    assert.equal(frozen.credit_lines.length, 1);
    const changed = JSON.parse(JSON.stringify(order));
    changed.items[0].variant_id = "variant_wrong";
    assert.throws(
      () => assertCheckoutOrderQuoteMatches(frozen, changed),
      /quote mismatch/,
    );
    await assert.rejects(
      cartService.updateLineItems(line.id, { quantity: 3 }),
      /Frozen cart changed/,
    );
    return {
      expected_quote_origin: "frozen_native_cart_not_reference_order",
      nonempty_cart_to_native_order_quote_matches: true,
      regenerated_ids_do_not_change_quote: true,
      changed_variant_rejects: true,
      source_cart_remains_frozen: true,
      transaction_locked_native_capture_matches_service_quote: true,
      atomic_admission_enforced: true,
      mismatch_rolls_back_native_rows_and_binding: true,
      concurrent_creates_one_bound_order: true,
      cart_derived_expected_evidence_immutable: true,
      ownership_and_provider_authenticated: false,
      production_accepted: false,
    };
  } finally {
    await guard.cleanup();
  }
};
