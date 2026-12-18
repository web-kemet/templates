import { test } from "node:test";
import assert from "node:assert/strict";
import {
  productInput,
  initialPrice,
  needsStorefrontTranslations,
} from "../apps/dashboard/lib/merchant-validation.ts";
function form(values = {}) {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    title_ar: "صابون",
    title_en: "Soap",
    handle: "soap-test",
    price: "19.95",
    ...values,
  }))
    f.set(k, v);
  return f;
}
test("product fields are trimmed, bilingual and handle constrained", () => {
  const result = productInput(
    form({ title_en: "  Soap  ", description_en: " Test " }),
  );
  assert.equal(result.metadata.title_en, "Soap");
  assert.equal(result.metadata.description_en, "Test");
  assert.equal(result.title, "صابون");
  for (const handle of [
    "../admin",
    "Bad Slug",
    "soap_test",
    "-soap",
    "soap--test",
    "صابون",
  ])
    assert.throws(() => productInput(form({ handle })));
  assert.throws(() => productInput(form({ title_ar: "" })));
  assert.throws(() => productInput(form({ description_en: "x".repeat(5001) })));
});
test("price validation accepts zero and rejects invalid/negative/nonfinite/precision inputs", () => {
  assert.equal(initialPrice(form({ price: "0" })), 0);
  assert.equal(initialPrice(form()), 19.95);
  for (const price of ["", "-1", "NaN", "Infinity", "1.001", "1e4", "1000001"])
    assert.throws(() => initialPrice(form({ price })));
});

test("stock counts and simple price guards protect unsupported input", async () => {
  const { stockInput, simplePrices, skuInput } =
    await import("../apps/dashboard/lib/merchant-validation.ts");
  for (const quantity of ["0", "12", "1000000"])
    assert.equal(stockInput(form({ quantity })), Number(quantity));
  for (const quantity of ["-1", "1.5", "1e3", "", "NaN", "1000001"])
    assert.throws(() => stockInput(form({ quantity })));
  assert.equal(
    simplePrices([{ currency_code: "sar" }, { currency_code: "usd" }]),
    true,
  );
  for (const prices of [
    [],
    [{ currency_code: "sar" }, { currency_code: "sar" }],
    [{ currency_code: "sar", min_quantity: 2 }],
    [{ currency_code: "sar", rules: { region_id: "reg_test" } }],
  ])
    assert.equal(simplePrices(prices), false);
  assert.throws(() => skuInput(form({ sku: "not a sku" })));
  assert.equal(skuInput(form({ sku: "SKU_123-TEST" })), "SKU_123-TEST");
  assert.equal(skuInput(form({ sku: "ÇİLEK-ŞĞÜ-100" })), "ÇİLEK-ŞĞÜ-100");
});

test("currency precision follows ISO currency fraction digits", () => {
  assert.equal(initialPrice(form({ price: "10" }), "jpy"), 10);
  assert.throws(() => initialPrice(form({ price: "10.5" }), "jpy"));
  assert.equal(initialPrice(form({ price: "10.125" }), "kwd"), 10.125);
  assert.throws(() => initialPrice(form({ price: "10.1251" }), "kwd"));
});

test("Turkish imported text cannot masquerade as storefront translations", () => {
  assert.equal(
    needsStorefrontTranslations({
      bulk_import_language: "tr",
      title_tr: "Çilek sabunu",
      title_en: "",
      title_ar: "",
    }),
    true,
  );
  assert.equal(
    needsStorefrontTranslations({
      bulk_import_language: "tr",
      title_tr: "Çilek sabunu",
      title_en: "Soap",
      title_ar: "صابون",
    }),
    false,
  );
  assert.equal(needsStorefrontTranslations({ title_en: "Legacy" }), false);
});
