import test from "node:test";
import assert from "node:assert/strict";
import { customerAddressInput } from "../apps/storefront/lib/customer-address-validation.ts";
function form(country = "tr") {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    first_name: "Test",
    last_name: "Customer",
    address_1: "Test street",
    city: "Istanbul",
    postal_code: "34000",
    country_code: country,
  }))
    f.set(k, v);
  return f;
}
test("saved addresses accept configured market countries without defaulting to Saudi Arabia", () => {
  assert.equal(
    customerAddressInput(form("TR"), ["tr", "ae"]).country_code,
    "tr",
  );
  assert.equal(
    customerAddressInput(form("ae"), ["tr", "ae"]).country_code,
    "ae",
  );
  assert.throws(() => customerAddressInput(form("sa"), ["tr", "ae"]));
  assert.throws(() => customerAddressInput(form("tr"), []));
  const missing = form();
  missing.delete("country_code");
  assert.throws(() => customerAddressInput(missing, ["tr"]));
});
test("saved address writes remain allowlisted and reject malformed or oversized fields", () => {
  const f = form();
  f.set("customer_id", "cus_other");
  f.set("is_default_shipping", "true");
  const result = customerAddressInput(f, ["tr"]);
  assert.equal(Object.hasOwn(result, "customer_id"), false);
  assert.equal(Object.hasOwn(result, "is_default_shipping"), false);
  for (const [field, value] of [
    ["city", "x".repeat(101)],
    ["address_1", "bad\u0000address"],
    ["first_name", ""],
    ["postal_code", ""],
  ]) {
    const invalid = form();
    invalid.set(field, value);
    assert.throws(() => customerAddressInput(invalid, ["tr"]));
  }
});
