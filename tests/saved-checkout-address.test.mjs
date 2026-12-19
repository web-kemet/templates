import test from "node:test";
import assert from "node:assert/strict";
import { savedCheckoutAddress } from "../apps/storefront/lib/checkout-validation.ts";
const own = {
  id: "addr_owned",
  first_name: "Test",
  last_name: "Customer",
  address_1: "Street",
  city: "Istanbul",
  postal_code: "34000",
  country_code: "tr",
  phone: "",
  email: "ignored@example.test",
  customer_id: "cus_not_posted",
  metadata: { secret: "not copied" },
};
test("saved checkout address projects owned native data and verified customer email only", () => {
  const values = savedCheckoutAddress(
    [own],
    "addr_owned",
    "verified@example.test",
    ["tr"],
  );
  assert.equal(values.email, "verified@example.test");
  assert.equal(values.country_code, "tr");
  assert.equal(Object.hasOwn(values, "customer_id"), false);
  assert.equal(Object.hasOwn(values, "metadata"), false);
  assert.equal(Object.hasOwn(values, "id"), false);
});
test("missing/deleted/foreign/ambiguous and out-of-market addresses fail before cart mutation", () => {
  for (const [addresses, id, countries] of [
    [[], "addr_owned", ["tr"]],
    [[own], "addr_foreign", ["tr"]],
    [[own], "addr_owned", ["sa"]],
    [[own, own], "addr_owned", ["tr"]],
    [[own], "../addr_owned", ["tr"]],
  ])
    assert.throws(() =>
      savedCheckoutAddress(addresses, id, "verified@example.test", countries),
    );
});
test("saved addresses pass the same checkout validation as manual entries", () => {
  assert.throws(() =>
    savedCheckoutAddress(
      [{ ...own, postal_code: "" }],
      "addr_owned",
      "verified@example.test",
      ["tr"],
    ),
  );
  assert.throws(() =>
    savedCheckoutAddress(
      [{ ...own, country_code: "sa", postal_code: "not-sa-postcode" }],
      "addr_owned",
      "verified@example.test",
      ["sa"],
    ),
  );
  assert.throws(() =>
    savedCheckoutAddress(
      [{ ...own, address_1: "bad\u0000address" }],
      "addr_owned",
      "verified@example.test",
      ["tr"],
    ),
  );
});
