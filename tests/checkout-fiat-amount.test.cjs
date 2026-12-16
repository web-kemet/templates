// Isolated pure amount-boundary tests; no database/provider/workflow execution.
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  checkoutFiatMinorUnits: minor,
  checkoutFiatAmountsEqual: equal,
} = require("../apps/backend/.medusa/server/src/lib/checkout-persistence/fiat-amount.js");
test("exact minor units respect two- and three-decimal currencies without rounding", () => {
  for (const currency of ["usd", "sar", "aed", "gbp", "cad", "try"]) {
    assert.equal(minor("12.34", currency), "1234");
    assert.equal(minor("12.3400", currency), "1234");
    assert.equal(minor("12.341", currency), null);
  }
  for (const currency of ["jod", "bhd", "omr"]) {
    assert.equal(minor("12.341", currency), "12341");
    assert.equal(minor("12.3411", currency), null);
  }
  assert.equal(minor("1e2", "usd"), "10000");
  assert.equal(minor(12.34, "usd"), "1234");
});
test("invalid evidence and non-positive values cannot authorize equality", () => {
  for (const value of [
    undefined,
    null,
    true,
    false,
    {},
    [],
    NaN,
    Infinity,
    -1,
    "",
    " ",
    "-1",
    "0x10",
    "12,34",
  ]) {
    assert.equal(minor(value, "usd"), null);
    assert.equal(equal(value, "usd", value, "usd"), false);
  }
  assert.equal(equal("0", "usd", "0.00", "usd"), false);
  assert.equal(equal("1", "usd", "1", "sar"), false);
  assert.equal(equal("1", "USD", "1", "USD"), false);
  assert.equal(equal("1", "zzz", "1", "zzz"), false);
});
test("amount identity is not JS Number equality; unsafe minor units reject", () => {
  assert.equal(
    equal("90071992547409.90", "usd", "90071992547409.91", "usd"),
    false,
  );
  assert.equal(
    equal("90071992547409.91", "usd", "90071992547409.910", "usd"),
    true,
  );
  assert.equal(minor("90071992547409.92", "usd"), null);
  assert.equal(equal("0.30000000000000004", "usd", "0.30", "usd"), false);
  assert.equal(equal("12.34", "usd", "12.3400", "usd"), true);
});
