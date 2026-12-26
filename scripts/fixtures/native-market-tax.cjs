// Disposable PostgreSQL only. No live rates, merchant data, payment or provider calls.
const assert = require("node:assert/strict");
const { Modules } = require("@medusajs/framework/utils");
const {
  updateTaxLinesWorkflow,
  updateRegionsWorkflow,
  deleteRegionsWorkflow,
  deleteTaxRegionsWorkflow,
} = require("@medusajs/medusa/core-flows");
exports.default = async function ({ container }) {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  assert.equal(process.env.CHECKOUT_NATIVE_PROBE_DIR, process.cwd());
  const root = process.env.CHECKOUT_MERCHANT_MODULE_ROOT;
  const { commerceSettings, saveCommerceSettings } = require(
    root + "/lib/commerce-settings.js",
  );
  const cartService = container.resolve(Modules.CART);
  const read = () => commerceSettings(container);
  const write = async (body) =>
    saveCommerceSettings(container, {
      _revision: (await read()).revision,
      confirm: true,
      ...body,
    });
  const initial = await read();
  assert.ok(initial.countries.some((c) => c.code === "tr" && !c.region_id));
  for (const [country, profile] of [
    ["tr", "tr_fiscal_review"],
    ["sa", "sa_zatca"],
    ["us", "us_jurisdiction_review"],
  ]) {
    const guidance = initial.tax_guidance.find(
      (g) => g.country_code === country,
    );
    assert.equal(guidance.fiscal_profile, profile);
    assert.equal(guidance.fiscal_issuance_ready, false);
  }
  await assert.rejects(
    write({
      operation: "country_tax",
      country_code: "us",
      rate: 5,
      name: "Not a federal VAT",
      code: "INVALID-US",
      tax_confirm: true,
    }),
    /jurisdiction/,
  );
  assert.deepEqual((await read()).tax_regions, initial.tax_regions);
  let state = await write({
    operation: "create_market",
    name: "Synthetic tax market",
    currency_code: "try",
    countries: "tr",
    automatic_taxes: false,
    is_tax_inclusive: false,
  });
  const market = state.regions.find((r) => r.name === "Synthetic tax market");
  const command = {
    operation: "market_country_tax",
    region_id: market.id,
    country_code: "tr",
    name: "Reviewed synthetic tax",
    code: "SYNTHETIC-TAX",
    rate: 20,
    automatic_taxes: true,
    is_tax_inclusive: false,
    tax_confirm: true,
  };
  for (const patch of [
    { confirm: false },
    { tax_confirm: false },
    { automatic_taxes: false },
    { country_code: "us" },
    { region_id: "reg_missing" },
    { rate: null },
    { rate: 101 },
    { rate: 1.00001 },
  ]) {
    await assert.rejects(write({ ...command, ...patch }));
  }
  await assert.rejects(
    saveCommerceSettings(container, {
      ...command,
      confirm: true,
      _revision: "stale",
    }),
  );
  state = await write(command);
  assert.equal(
    state.regions.find((r) => r.id === market.id).automatic_taxes,
    true,
  );
  assert.equal(
    state.regions.find((r) => r.id === market.id).is_tax_inclusive,
    false,
  );
  assert.equal(
    state.tax_guidance.find((g) => g.country_code === "tr").origin,
    "saved",
  );
  assert.equal(
    state.tax_guidance.find((g) => g.country_code === "tr").rate,
    20,
  );
  assert.deepEqual(
    state.tax_regions.filter((r) => r.country_code !== "tr"),
    initial.tax_regions,
  );
  const products = await container
    .resolve(Modules.PRODUCT)
    .listProducts(
      { handle: "bulk-native-one" },
      { relations: ["variants"], take: 1 },
    );
  const product = products[0],
    variant = product.variants[0];
  async function calculate({
    inclusive = false,
    discount = 0,
    rate = 20,
    country = "tr",
  } = {}) {
    await write({ ...command, rate, is_tax_inclusive: inclusive });
    const cart = await cartService.createCarts({
      currency_code: "try",
      region_id: market.id,
      email: "tax-synthetic@example.test",
      shipping_address: {
        first_name: "Synthetic",
        last_name: "Tax",
        address_1: "Test only",
        country_code: country,
      },
      items: [
        {
          title: "Tax item",
          product_id: product.id,
          variant_id: variant.id,
          quantity: 2,
          unit_price: inclusive ? 12 : 10,
          is_tax_inclusive: inclusive,
        },
      ],
    });
    const original = await cartService.retrieveCart(cart.id, {
      relations: ["items"],
    });
    if (discount)
      await cartService.setLineItemAdjustments(cart.id, [
        {
          item_id: original.items[0].id,
          code: "SYNTHETIC-DISCOUNT",
          amount: discount,
        },
      ]);
    await cartService.addShippingMethods(cart.id, [
      {
        name: "Synthetic shipping",
        amount: inclusive ? 2.4 : 2,
        is_tax_inclusive: inclusive,
      },
    ]);
    await updateTaxLinesWorkflow(container).run({
      input: { cart_id: cart.id },
    });
    return cartService.retrieveCart(cart.id, {
      relations: [
        "items",
        "items.adjustments",
        "items.tax_lines",
        "shipping_methods",
        "shipping_methods.tax_lines",
      ],
    });
  }
  const exclusive = await calculate();
  assert.equal(Number(exclusive.tax_total), 4.4);
  assert.equal(Number(exclusive.total), 26.4);
  assert.equal(Number(exclusive.items[0].tax_lines[0].rate), 20);
  assert.equal(Number(exclusive.shipping_methods[0].tax_lines[0].rate), 20);
  const discounted = await calculate({ discount: 2 });
  assert.equal(Number(discounted.tax_total), 4);
  assert.equal(Number(discounted.total), 24);
  const inclusive = await calculate({ inclusive: true });
  assert.equal(Number(inclusive.total), 26.4);
  assert.equal(Number(inclusive.tax_total), 4.4);
  const zero = await calculate({ rate: 0 });
  assert.equal(Number(zero.tax_total), 0);
  assert.equal(Number(zero.total), 22);
  assert.equal(
    (await read()).tax_guidance.find((g) => g.country_code === "tr").rate,
    0,
  );
  // Advanced country rules must not be silently replaced by the guide.
  const tax = (await read()).tax_regions.find(
    (r) => r.country_code === "tr" && !r.parent_id,
  );
  await container.resolve(Modules.TAX).createTaxRateRules({
    tax_rate_id: tax.tax_rates[0].id,
    reference: "product",
    reference_id: product.id,
  });
  await assert.rejects(write(command));
  await updateRegionsWorkflow(container).run({
    input: { selector: { id: market.id }, update: { countries: [] } },
  });
  await deleteTaxRegionsWorkflow(container).run({ input: { ids: [tax.id] } });
  await deleteRegionsWorkflow(container).run({ input: { ids: [market.id] } });
  assert.equal(
    (await read()).countries.find((c) => c.code === "tr").region_id,
    null,
  );
  console.log(
    "Native guided tax setup PASS: native rate + automatic mode, stale/confirmation/ownership/advanced guards, actual native cart taxes on items and shipping, inclusive/exclusive, discount and explicit zero. No live provider calls or legal-rate verification.",
  );
};
