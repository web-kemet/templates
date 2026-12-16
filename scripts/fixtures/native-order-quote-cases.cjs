// SCRATCH acceptance of relational quote enforcement; not a production quote builder.
const assert = require("node:assert/strict");
module.exports = async function quoteCases({
  db,
  service,
  input,
  reserve,
  create,
  counts,
}) {
  const mismatch = /Admitted quote mismatch/;
  const changes = [
    { items: [{ ...input().items[0], unit_price: "99.99" }] },
    { items: [{ ...input().items[0], quantity: 2 }] },
    {
      items: [
        {
          ...input().items[0],
          tax_lines: [{ code: "fixture-tax", rate: "7" }],
        },
      ],
    },
    {
      items: [
        {
          ...input().items[0],
          adjustments: [{ code: "fixture-discount", amount: "1" }],
        },
      ],
    },
    { shipping_methods: [{ name: "Fixture shipping", amount: "1" }] },
    { credit_lines: [{ amount: "1", reference: "fixture-credit" }] },
    { email: "different-synthetic@example.test" },
  ];
  for (let n = 0; n < changes.length; n++) {
    const id = `admission_wrong_quote_${n}`;
    await reserve(id, `cart_wrong_quote_${n}`);
    const before = await counts();
    await assert.rejects(create(id, changes[n]), mismatch);
    assert.deepEqual(await counts(), before);
    const row = await db("probe_order_admission").where({ id }).first();
    assert.equal(row.state, "authorized");
    assert.equal(row.order_id, null);
  }
  const rich = {
    ...input(),
    shipping_address: {
      first_name: "Synthetic",
      last_name: "Fixture",
      address_1: "Test only",
      city: "Fixture",
      country_code: "us",
    },
    items: [
      {
        ...input().items[0],
        tax_lines: [{ code: "fixture-tax", rate: "7" }],
        adjustments: [{ code: "fixture-discount", amount: "1" }],
      },
    ],
    shipping_methods: [
      {
        name: "Fixture shipping",
        amount: "2",
        tax_lines: [{ code: "fixture-shipping-tax", rate: "7" }],
        adjustments: [{ code: "fixture-shipping-discount", amount: "0.2" }],
      },
    ],
    credit_lines: [{ amount: "0.1", reference: "fixture-credit" }],
  };
  const reference = await service.createOrders(rich);
  const expected = (
    await db.raw("select probe_quote_projection(?) as quote", [reference.id])
  ).rows[0].quote;
  await reserve("admission_rich_quote", "cart_rich_quote", expected);
  const admitted = await create("admission_rich_quote", rich);
  const association = await db("order_item")
    .where({ order_id: admitted.id })
    .first();
  const shipping = await db("order_shipping")
    .where({ order_id: admitted.id })
    .first();
  const order = await db("order").where({ id: admitted.id }).first();
  const mutations = [
    () =>
      db("order_summary")
        .where({ order_id: admitted.id })
        .update({
          totals: db.raw(
            `jsonb_set(totals,'{current_order_total}','999'::jsonb)`,
          ),
        }),
    () =>
      db("order_item").where({ id: association.id }).update({ quantity: 9 }),
    () =>
      db("order_line_item")
        .where({ id: association.item_id })
        .update({ unit_price: 77 }),
    () =>
      db("order_line_item")
        .where({ id: association.item_id })
        .update({ deleted_at: db.fn.now() }),
    () =>
      db("order_line_item_tax_line")
        .where({ item_id: association.item_id })
        .update({ rate: 8 }),
    () =>
      db("order_line_item_adjustment")
        .where({ item_id: association.item_id })
        .update({ amount: 3 }),
    () =>
      db("order_shipping_method")
        .where({ id: shipping.shipping_method_id })
        .update({ amount: 4 }),
    () =>
      db("order_shipping_method_tax_line")
        .where({ shipping_method_id: shipping.shipping_method_id })
        .update({ rate: 8 }),
    () =>
      db("order_shipping_method_adjustment")
        .where({ shipping_method_id: shipping.shipping_method_id })
        .update({ amount: 1 }),
    () =>
      db("order_credit_line")
        .where({ order_id: admitted.id })
        .update({ amount: 5 }),
    () =>
      db("order_address")
        .where({ id: order.shipping_address_id })
        .update({ country_code: "ca" }),
    () => db("order_item").where({ id: association.id }).delete(),
  ];
  for (const mutate of mutations) await assert.rejects(mutate(), mismatch);
  await assert.rejects(
    db("probe_order_admission")
      .where({ id: "admission_rich_quote" })
      .update({ expected_quote: {} }),
    /immutable/,
  );
  await assert.rejects(
    db.raw("truncate order_line_item cascade"),
    /prevents truncate/,
  );
  // Financial checks exclude fulfillment counters; this is not a full fulfillment acceptance test.
  await db("order_item")
    .where({ id: association.id })
    .update({
      fulfilled_quantity: 1,
      raw_fulfilled_quantity: JSON.stringify({ value: "1", precision: 20 }),
    });
  assert.deepEqual(
    (await db.raw("select probe_quote_projection(?) as quote", [admitted.id]))
      .rows[0].quote,
    expected,
  );
  return {
    wrong_quote_native_creations_rollback: true,
    nonempty_tax_discount_shipping_credit_address_quote_matches: true,
    direct_financial_child_and_address_mutations_reject: true,
    quote_evidence_immutable: true,
    summary_pricing_mutations_reject: true,
    financial_truncate_rejects: true,
    fulfillment_counter_update_preserves_quote: true,
    quote_provenance: "synthetic_reference_order_only_not_authenticated_cart",
    production_accepted: false,
  };
};
