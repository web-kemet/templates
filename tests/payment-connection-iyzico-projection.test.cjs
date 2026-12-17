const test = require("node:test");
const assert = require("node:assert/strict");
const {
  nativeIyzicoProjection,
} = require("../apps/backend/.medusa/server/src/lib/native-iyzico-projection.js");
const key = "synthetic-independent-projection-secret-0000";
function fixture() {
  return {
    cart: {
      id: "cart_synthetic",
      currency_code: "try",
      total: 25,
      shipping_total: 3,
      email: "synthetic@example.test",
      region: { countries: [{ iso_2: "tr", display_name: "Turkey" }] },
      shipping_address: {
        first_name: "Synthetic",
        last_name: "Buyer",
        address_1: "Synthetic address",
        city: "Istanbul",
        country_code: "tr",
      },
      items: [
        {
          id: "cali_synthetic",
          title: "Merchandise",
          quantity: 2,
          total: 22,
          requires_shipping: true,
        },
      ],
    },
    session: {
      id: "payses_synthetic",
      provider_id: "pp_iyzico_iyzico",
      amount: 25,
      currency_code: "try",
    },
    buyer: {
      identityNumber: "11111111111",
      trustedIp: "192.0.2.1",
      billingSameAsShipping: true,
    },
  };
}
test("native iyzico projection uses actual cart totals, explicit billing consent, country names and buyer identity", () => {
  const f = fixture(),
    result = nativeIyzicoProjection(f.cart, f.session, f.buyer, key);
  assert.equal(result.iyzico_checkout.amount, "25.00");
  assert.equal(result.iyzico_checkout.items[0].price, "22.00");
  assert.equal(result.iyzico_checkout.items[1].price, "3.00");
  assert.equal(result.iyzico_checkout.shippingAddress.country, "Turkey");
  assert.equal(
    result.iyzico_checkout.buyer.identityNumber,
    f.buyer.identityNumber,
  );
  assert.match(result.iyzico_projection_signature, /^[a-f0-9]{64}$/);
});
test("native iyzico projection rejects stale totals, wrong sessions, completed carts and incomplete item projections", () => {
  for (const mutate of [
    (f) => (f.session.amount = 24),
    (f) => (f.session.currency_code = "usd"),
    (f) => (f.session.provider_id = "pp_stripe_stripe"),
    (f) => (f.cart.completed_at = new Date()),
    (f) => (f.cart.items[0].total = 21),
    (f) => (f.cart.items[0].requires_shipping = undefined),
    (f) => (f.cart.items[0].quantity = 0),
    (f) => f.cart.items.push({ ...f.cart.items[0] }),
    (f) => (f.cart.total = 25.001),
    (f) => (f.cart.items[0].total = 0),
  ]) {
    const f = fixture();
    mutate(f);
    assert.throws(() =>
      nativeIyzicoProjection(f.cart, f.session, f.buyer, key),
    );
  }
});
test("native iyzico projection never invents missing identity, IP, country or billing address", () => {
  for (const mutate of [
    (f) => (f.buyer.identityNumber = ""),
    (f) => (f.buyer.trustedIp = "not-an-IP"),
    (f) => (f.buyer.billingSameAsShipping = false),
    (f) => (f.cart.region.countries = []),
    (f) => (f.cart.email = ""),
    (f) => (f.cart.shipping_address.first_name = ""),
  ]) {
    const f = fixture();
    mutate(f);
    assert.throws(() =>
      nativeIyzicoProjection(f.cart, f.session, f.buyer, key),
    );
  }
});
test("native iyzico projection binds the actual native session and exact decimals without rounding", () => {
  const f = fixture(),
    one = nativeIyzicoProjection(f.cart, f.session, f.buyer, key);
  f.session.id = "payses_other";
  const two = nativeIyzicoProjection(f.cart, f.session, f.buyer, key);
  assert.notEqual(
    one.iyzico_projection_signature,
    two.iyzico_projection_signature,
  );
  f.cart.items[0].total = "0.10";
  f.cart.shipping_total = "0.20";
  f.cart.total = "0.30";
  f.session.amount = "0.30";
  assert.equal(
    nativeIyzicoProjection(f.cart, f.session, f.buyer, key).iyzico_checkout
      .amount,
    "0.30",
  );
});

test("native iyzico projection accepts framework BigNumber and PostgreSQL padding without rounding", () => {
  const { createRequire } = require("node:module");
  const { resolve } = require("node:path");
  const backend = createRequire(resolve("apps/backend/package.json"));
  const { BigNumber } = backend("@medusajs/framework/utils");
  const f = fixture();
  f.cart.total = new BigNumber("25.000000000000000000");
  f.cart.shipping_total = new BigNumber("3.000000000000000000");
  f.cart.items[0].total = new BigNumber("22.000000000000000000");
  f.session.amount = "25.000000000000000000";
  assert.equal(
    nativeIyzicoProjection(f.cart, f.session, f.buyer, key).iyzico_checkout
      .amount,
    "25.00",
  );
  f.cart.total = new BigNumber("25.000001");
  assert.throws(() => nativeIyzicoProjection(f.cart, f.session, f.buyer, key));
});
