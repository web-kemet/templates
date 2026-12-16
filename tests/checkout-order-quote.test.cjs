// Pure quote comparison only; no provider, DB or workflow execution.
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  checkoutOrderQuote: quote,
  checkoutOrderQuoteHash: hash,
  assertCheckoutOrderQuoteMatches: matches,
} = require("../apps/backend/.medusa/server/src/lib/checkout-persistence/order-quote.js");
const clone = (v) => JSON.parse(JSON.stringify(v));
function fixture() {
  return {
    id: "cart_fixture",
    currency_code: "usd",
    email: "synthetic@example.test",
    region_id: null,
    customer_id: null,
    sales_channel_id: null,
    locale: "en",
    total: "10.01",
    subtotal: "10.01",
    tax_total: "0",
    discount_total: "0",
    shipping_total: "0",
    shipping_address: {
      id: "address1",
      first_name: "Synthetic",
      country_code: "us",
      metadata: { b: 2, a: 1 },
    },
    billing_address: null,
    items: [
      {
        id: "item1",
        title: "Fixture",
        quantity: 1,
        raw_quantity: { value: "1", precision: 20 },
        unit_price: "10.01",
        raw_unit_price: { value: "10.01", precision: 20 },
        tax_lines: [],
        adjustments: [],
        metadata: { a: 1, b: 2 },
      },
    ],
    shipping_methods: [
      {
        id: "shipping1",
        name: "Fixture shipping",
        amount: "0",
        tax_lines: [],
        adjustments: [],
      },
    ],
    credit_lines: [],
  };
}
test("cart-order quote omits generated identities, normalizes decimal representations and sorts JSON keys", () => {
  const cart = fixture(),
    order = clone(cart);
  order.id = "order_fixture";
  order.items[0].id = "new_item";
  order.shipping_address.id = "new_address";
  order.shipping_methods[0].id = "new_shipping";
  order.total = "1.001e1";
  order.items[0].unit_price = "10.0100";
  order.items[0].metadata = { b: 2, a: 1 };
  order.shipping_address.metadata = { a: 1, b: 2 };
  assert.doesNotThrow(() => matches(cart, order));
  assert.equal(quote(cart).version, "cart-order-quote-v1");
  assert.deepEqual(cart, fixture());
});
test("quote rows are compared as multisets, not keyed by regenerated IDs", () => {
  const cart = fixture();
  cart.items.push({ ...clone(cart.items[0]), title: "Other" });
  cart.items[0].tax_lines = [
    { code: "a", rate: "5" },
    { code: "b", rate: 2 },
  ];
  const order = clone(cart);
  order.items[0].tax_lines.reverse();
  order.items.reverse();
  assert.equal(hash(cart), hash(order));
  order.items.push(clone(order.items[0]));
  assert.notEqual(hash(cart), hash(order));
});
test("financial, ownership, delivery and item changes cannot compare equal", () => {
  const changes = [
    (c) => (c.total = "10.02"),
    (c) => (c.subtotal = "10.02"),
    (c) => (c.tax_total = "1"),
    (c) => (c.shipping_total = "1"),
    (c) => (c.discount_total = "1"),
    (c) => (c.currency_code = "sar"),
    (c) => (c.customer_id = "cus_other"),
    (c) => (c.region_id = "reg_other"),
    (c) => (c.sales_channel_id = "sc_other"),
    (c) => (c.email = "other@example.test"),
    (c) => (c.locale = "ar"),
    (c) => (c.shipping_address.country_code = "ca"),
    (c) => (c.billing_address = { country_code: "us" }),
    (c) => (c.items[0].quantity = 2),
    (c) => {
      delete c.items[0].raw_unit_price;
      c.items[0].unit_price = "10.02";
    },
    (c) => (c.items[0].compare_at_unit_price = "20"),
    (c) => (c.items[0].variant_id = "variant_other"),
    (c) => (c.items[0].is_tax_inclusive = true),
    (c) => (c.items[0].is_discountable = false),
    (c) => (c.items[0].requires_shipping = false),
    (c) => (c.items[0].is_giftcard = true),
    (c) => (c.items[0].is_custom_price = true),
    (c) => c.items[0].tax_lines.push({ code: "vat", rate: "7" }),
    (c) => c.items[0].adjustments.push({ amount: "1", code: "promo" }),
    (c) => (c.shipping_methods[0].amount = "1"),
    (c) => (c.shipping_methods[0].shipping_option_id = "so_other"),
    (c) => c.shipping_methods[0].tax_lines.push({ rate: "1" }),
    (c) => c.shipping_methods[0].adjustments.push({ amount: "1" }),
    (c) => c.credit_lines.push({ amount: "1", reference: "refund" }),
  ];
  for (const change of changes) {
    const changed = fixture();
    change(changed);
    assert.throws(
      () => matches(fixture(), changed),
      /quote (mismatch|evidence)/,
    );
  }
});
test("missing relation loads and invalid amount/raw evidence fail closed", () => {
  const changes = [
    (c) => delete c.customer_id,
    (c) => delete c.region_id,
    (c) => delete c.sales_channel_id,
    (c) => delete c.email,
    (c) => delete c.locale,
    (c) => delete c.items,
    (c) => delete c.shipping_methods,
    (c) => delete c.credit_lines,
    (c) => delete c.shipping_address,
    (c) => delete c.billing_address,
    (c) => delete c.items[0].tax_lines,
    (c) => delete c.items[0].adjustments,
    (c) => delete c.shipping_methods[0].tax_lines,
    (c) => delete c.shipping_methods[0].adjustments,
    (c) => (c.items = []),
    (c) => (c.items[0].quantity = 0),
    (c) => (c.items[0].quantity = "1.5"),
    (c) => (c.items[0].quantity = Number.MAX_SAFE_INTEGER + 1),
    (c) => (c.items[0].raw_unit_price.value = "99"),
    (c) => (c.items[0].raw_quantity.value = "2"),
    (c) => (c.total = "10.011"),
    (c) => (c.total = "0"),
    (c) => (c.total = Infinity),
    (c) => (c.total = true),
    (c) => (c.total = {}),
    (c) => (c.items[0].title = ""),
    (c) => (c.items[0].is_giftcard = "false"),
    (c) => (c.items[0].unit_price = "-1"),
    (c) => (c.currency_code = "USD"),
    (c) => (c.currency_code = "xxx"),
    (c) => (c.shipping_address.metadata = JSON.parse('{"__proto__":{}}')),
    (c) => (c.items[0].metadata = new Date()),
    (c) => (c.items[0].metadata = { secret: NaN }),
  ];
  for (const change of changes) {
    const c = fixture();
    change(c);
    assert.throws(
      () => quote(c),
      /^Error: Invalid checkout order quote evidence$/,
    );
  }
});
test("resource limits and error messages never echo source evidence", () => {
  const c = fixture();
  c.items[0].title = "SYNTHETIC_PRIVATE_VALUE";
  c.items[0].metadata = { nested: {} };
  let at = c.items[0].metadata.nested;
  for (let i = 0; i < 20; i++) at = at.next = {};
  assert.throws(
    () => quote(c),
    (e) => !e.message.includes("SYNTHETIC_PRIVATE_VALUE"),
  );
  const many = fixture();
  many.items = Array.from({ length: 201 }, () => fixture().items[0]);
  assert.throws(() => quote(many), /Invalid/);
});

test("source DTO traversal is bounded and rejects accessors without executing them", () => {
  const c = fixture();
  let invoked = false;
  Object.defineProperty(c, "ignored", {
    enumerable: true,
    get() {
      invoked = true;
      return "unexpected";
    },
  });
  assert.throws(() => quote(c), /Invalid/);
  assert.equal(invoked, false);
  const withArray = fixture();
  withArray.items[0].metadata = [null];
  Object.defineProperty(withArray.items[0].metadata, "0", {
    enumerable: true,
    get() {
      invoked = true;
      return "unexpected";
    },
  });
  assert.throws(() => quote(withArray), /Invalid/);
  assert.equal(invoked, false);

  const huge = fixture();
  huge.ignored = "x".repeat(1048577);
  assert.throws(() => quote(huge), /Invalid/);
  const cyclic = fixture();
  cyclic.ignored = cyclic;
  assert.throws(() => quote(cyclic), /Invalid/);
});
