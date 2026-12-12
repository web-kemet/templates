import { test } from "node:test";
import assert from "node:assert/strict";
import { catalogPlan, realProducts } from "../scripts/catalog-plan.mjs";
test("approved catalog has exactly six stable handles", () => {
  assert.equal(realProducts.length, 6);
  assert.equal(new Set(realProducts.map((p) => p.handle)).size, 6);
  assert.ok(realProducts.every((p) => p.en && p.ar && p.media));
});
test("existing real products are preserved regardless of edits or publication state", () => {
  const product = {
    id: "mine",
    handle: "bubbles-honey",
    title: "My edited honey",
    status: "draft",
    metadata: { title_en: "Edited" },
  };
  const plan = catalogPlan([product]);
  assert.equal(plan.preserve[0], product);
  assert.equal(plan.create.length, 5);
  assert.equal(plan.withdraw.length, 0);
});
test("withdrawal is limited to explicitly known legacy demo handles", () => {
  const legacy = {
    id: "old",
    handle: "bubbles-olive",
    metadata: { demo: true },
    status: "published",
  };
  const merchant = {
    id: "custom",
    handle: "bubbles-rose",
    metadata: { demo: false },
  };
  const unrelated = {
    id: "other",
    handle: "other-brand",
    metadata: { demo: true },
  };
  const unknown = {
    id: "unknown",
    handle: "bubbles-custom",
    metadata: { demo: true },
  };
  const plan = catalogPlan([legacy, merchant, unrelated, unknown]);
  assert.deepEqual(plan.withdraw, [legacy]);
  assert.deepEqual(plan.untouched, [merchant, unrelated, unknown]);
});
test("rerunning on reconciled data does not create or withdraw again", () => {
  const all = realProducts.map((p) => ({ ...p, status: "draft" }));
  const old = {
    handle: "bubbles-olive",
    metadata: { demo: true, bubbles_catalog_withdrawn: true },
  };
  const plan = catalogPlan([...all, old]);
  assert.equal(plan.create.length, 0);
  assert.equal(plan.withdraw.length, 0);
  assert.equal(plan.preserve.length, 6);
});
test("ambiguous approved handles fail closed", () => {
  assert.throws(
    () =>
      catalogPlan([{ handle: "bubbles-honey" }, { handle: "bubbles-honey" }]),
    /Ambiguous/,
  );
});
