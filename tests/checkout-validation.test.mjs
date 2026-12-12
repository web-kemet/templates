import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addressInput,
  addressError,
} from "../apps/storefront/lib/checkout-validation.ts";
const valid = {
  first_name: " Hadi ",
  last_name: "Test",
  address_1: "12 Street",
  address_2: "",
  city: "Riyadh",
  postal_code: "12345",
  country_code: "SA",
  phone: "+966 50 123 4567",
  email: "hadi@example.test",
};
function check(overrides = {}, countries = ["sa"]) {
  const f = new FormData();
  for (const [k, v] of Object.entries({ ...valid, ...overrides })) f.set(k, v);
  return addressInput(f, countries);
}
test("valid address trims values and normalizes country and Arabic postal digits", () => {
  let r = check({ postal_code: "١٢٣٤٥" });
  assert.deepEqual(r.errors, {});
  assert.equal(r.values.postal_code, "12345");
  assert.equal(r.values.first_name, "Hadi");
  assert.equal(r.values.country_code, "sa");
  assert.deepEqual(check({ postal_code: "۱۲۳۴۵" }).errors, {});
});
test("rejects missing fields, unsupported countries, invalid postal/email/phone and oversized/control input without accepting truncation", () => {
  for (const name of ["first_name", "last_name", "address_1", "city"])
    assert.ok(check({ [name]: "" }).errors[name]);
  for (const values of [
    { country_code: "us" },
    { postal_code: "1234" },
    { email: "a@@b.test" },
    { phone: "call me" },
    { first_name: "x".repeat(201) },
    { address_1: "line\nnext" },
  ])
    assert.ok(Object.keys(check(values).errors).length);
  assert.equal(
    check({ first_name: "x".repeat(201) }).values.first_name.length,
    201,
  );
});
test("optional fields and non-Saudi postal formats are supported only when country belongs to cart region", () => {
  assert.deepEqual(check({ phone: "", address_2: "" }).errors, {});
  assert.deepEqual(
    check({ country_code: "us", postal_code: "10001-0001" }, ["us"]).errors,
    {},
  );
  assert.equal(check({}, []).errors.country_code, "country");
});
test("safe bilingual field messages never echo supplied content", () => {
  assert.ok(addressError("email", false).includes("email"));
  assert.match(addressError("postal", true), /بريد/);
  assert.ok(!addressError("<script>", false).includes("<script>"));
});
