import test from "node:test";
import assert from "node:assert/strict";
import {
  resolveLocale,
  direction,
  isLocale,
} from "../packages/locale/src/index.ts";

test("system language selects Arabic including regional tags", () => {
  assert.equal(resolveLocale(undefined, "ar-SA,ar;q=0.9,en;q=0.8"), "ar");
  assert.equal(resolveLocale(undefined, "tr-TR,ar;q=0.8,en;q=0.5"), "ar");
});
test("weighted preferences, exclusions, unknown and malformed languages", () => {
  assert.equal(resolveLocale(undefined, "ar;q=0.1,en-US;q=0.9"), "en");
  assert.equal(resolveLocale(undefined, "ar;q=0,en;q=0.5"), "en");
  assert.equal(resolveLocale(undefined, "ar;q=abc,en"), "en");
  assert.equal(resolveLocale(undefined, "ar;q=9,en"), "en");
  assert.equal(resolveLocale(undefined, null), "en");
  assert.equal(resolveLocale(undefined, "fr,de"), "en");
});
test("manual cookie overrides system settings; invalid cookies ignored", () => {
  assert.equal(resolveLocale("en", "ar-SA"), "en");
  assert.equal(resolveLocale("ar", "en-US"), "ar");
  assert.equal(resolveLocale("xx", "ar-SA"), "ar");
  assert.equal(isLocale("ar-SA"), false);
  assert.equal(direction("ar"), "rtl");
  assert.equal(direction("en"), "ltr");
});
