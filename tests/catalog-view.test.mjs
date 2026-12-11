import assert from "node:assert/strict";
import { test } from "node:test";
import {
  catalogView,
  available,
  preferredVariant,
  collectionTitle,
} from "../apps/storefront/lib/catalog-view.ts";
const variant = (id, amount, stock = 3) => ({
  id,
  title: id,
  sku: id,
  manage_inventory: true,
  allow_backorder: false,
  inventory_quantity: stock,
  calculated_price: { calculated_amount: amount, currency_code: "sar" },
});
const product = (id, en, ar, variants, collection = "everyday") => ({
  id,
  handle: id,
  title: ar,
  metadata: { title_en: en },
  variants,
  collection: { id: collection, handle: collection, title: collection },
});
const items = [
  product("olive", "Olive soap", "صابون زيتون", [
    variant("olive-small", 25),
    variant("olive-large", 35),
  ]),
  product(
    "rose",
    "Rose soap",
    "صابون الورد",
    [variant("rose", 20, 0)],
    "botanical",
  ),
  product("oat", "Oat soap", "صابون الشوفان", [variant("oat", 0)]),
];
test("inventory states are conservative; backorder/unmanaged inventory and zero prices work", () => {
  assert.equal(available(variant("sold", 2, 0)), false);
  assert.equal(
    available({ ...variant("unknown", 2), inventory_quantity: undefined }),
    false,
  );
  assert.equal(
    available({ ...variant("unmanaged", 2, 0), manage_inventory: false }),
    true,
  );
  assert.equal(
    available({ ...variant("backorder", 2, 0), allow_backorder: true }),
    true,
  );
  assert.equal(available(variant("free", 0)), true);
  assert.equal(available({ id: "no-price", manage_inventory: false }), false);
  assert.equal(
    preferredVariant({
      ...items[0],
      variants: [variant("sold", 10, 0), variant("ready", 25)],
    }).id,
    "ready",
  );
});
test("search handles Arabic diacritics, English case, SKU; composes collection/availability", () => {
  assert.equal(catalogView(items, { q: "OLIVE" }, "en").total, 1);
  assert.equal(catalogView(items, { q: "زَيْتُون" }, "ar").total, 1);
  assert.equal(catalogView(items, { q: "olive-large" }, "en").total, 1);
  assert.equal(catalogView(items, { collection: "botanical" }, "en").total, 1);
  assert.equal(
    catalogView(items, { stock: "available", collection: "botanical" }, "en")
      .total,
    0,
  );
  assert.equal(catalogView(items, { q: "not-in-catalog" }, "en").total, 0);
  assert.equal(collectionTitle(items[0], "en"), "Everyday");
});
test("sort uses minimum price, does not mutate input, and validates pagination", () => {
  assert.deepEqual(
    catalogView(items, { sort: "price-asc" }, "en").products.map((p) => p.id),
    ["oat", "rose", "olive"],
  );
  assert.deepEqual(
    catalogView(items, { sort: "price-desc" }, "en").products.map((p) => p.id),
    ["olive", "rose", "oat"],
  );
  assert.equal(items[0].id, "olive");
  const many = Array.from({ length: 13 }, (_, i) => ({
    ...items[0],
    id: String(i),
  }));
  assert.equal(catalogView(many, {}, "en").products.length, 12);
  assert.equal(catalogView(many, { p: "2" }, "en").products.length, 1);
  assert.equal(catalogView(many, { p: "900" }, "en").page, 2);
  for (const p of ["NaN", "-1", "Infinity", "1.5"])
    assert.equal(catalogView(many, { p }, "en").page, 1);
  assert.equal(catalogView([], { p: "2" }, "en").pages, 1);
});
