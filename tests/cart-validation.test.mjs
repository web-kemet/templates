import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cartQuantity,
  couponCode,
  couponApplied,
  cartFeedback,
} from "../apps/storefront/lib/cart-validation.ts";
test("quantity requires a whole quantity from 1 to 100", () => {
  for (const value of ["1", "2", "100"])
    assert.equal(cartQuantity(value), Number(value));
  for (const value of [
    null,
    "",
    "0",
    "-1",
    "101",
    "1.5",
    "1e2",
    " 2",
    "Infinity",
    "9007199254740993",
  ])
    assert.throws(() => cartQuantity(value));
});
test("coupon validation and acceptance use the returned Medusa promotions", () => {
  assert.equal(couponCode(" SAVE15 "), "SAVE15");
  assert.equal(couponCode(""), "");
  assert.throws(() => couponCode("x".repeat(81)));
  assert.throws(() => couponCode("CODE\nOTHER"));
  assert.equal(couponApplied(undefined, "SAVE15"), false);
  assert.equal(
    couponApplied([{ code: "SAVE15", is_automatic: true }], "SAVE15"),
    false,
  );
  assert.equal(couponApplied([{ code: "OTHER" }], "SAVE15"), false);
  assert.equal(
    couponApplied([{ code: "SAVE15", is_automatic: false }], "SAVE15"),
    true,
  );
});
test("cart feedback is localized and never reflects arbitrary input", () => {
  for (const ar of [false, true]) {
    for (const code of ["add", "quantity", "remove", "coupon"]) {
      assert.ok(cartFeedback(ar, code));
      assert.ok(cartFeedback(ar, undefined, code));
    }
    assert.ok(cartFeedback(ar, undefined, "coupon-removed"));
    assert.equal(cartFeedback(ar, "<script>"), undefined);
  }
});
