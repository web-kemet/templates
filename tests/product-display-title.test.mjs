import test from "node:test";
import assert from "node:assert/strict";
import { productDisplayTitle } from "../apps/dashboard/lib/product-display-title.ts";
test("product list selects the separate locale source without changing metadata", () => {
  const product = {
      title: "Native title",
      metadata: {
        title_en: "English title",
        title_ar: "عنوان عربي",
        title_tr: "Türkçe ürün ıİşğçöü",
      },
    },
    before = JSON.stringify(product);
  for (const locale of ["en", "ar", "tr"])
    assert.equal(
      productDisplayTitle(product, locale),
      product.metadata[`title_${locale}`],
    );
  assert.equal(JSON.stringify(product), before);
});
test("missing, blank or non-string locale metadata falls back to native title, not another translation", () => {
  for (const value of [undefined, null, "", "  ", {}, [], false, 123])
    assert.equal(
      productDisplayTitle(
        {
          title: "Native title",
          metadata: { title_tr: value, title_en: "English source" },
        },
        "tr",
      ),
      "Native title",
    );
  assert.equal(
    productDisplayTitle({ title: "Native title" }, "en"),
    "Native title",
  );
  assert.equal(
    productDisplayTitle(
      { title: "Native title", metadata: { title_tr: "<img src=x>" } },
      "tr",
    ),
    "<img src=x>",
  );
});
