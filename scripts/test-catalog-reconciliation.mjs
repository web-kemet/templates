import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { realProducts, catalogPlan } from "./catalog-plan.mjs";
const accounts = JSON.parse(readFileSync(".local/accounts.json"));
const base = "http://127.0.0.1:9000";
const response = await fetch(base + "/auth/user/emailpass", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(accounts.admin),
});
assert.equal(response.status, 200);
const { token } = await response.json();
async function api(path) {
  const r = await fetch(base + "/admin" + path, {
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(r.status, 200);
  return r.json();
}
const before = (await api("/products?limit=100")).products;
const retained = new Map();
for (const p of catalogPlan(before).preserve)
  retained.set(
    p.id,
    (await api(`/products/${p.id}?fields=+metadata,*variants.prices,*images`))
      .product,
  );
const preview = execFileSync(
  process.execPath,
  ["scripts/reconcile-catalog.mjs"],
  { encoding: "utf8" },
);
assert.match(preview, /No data changed/);
assert.deepEqual((await api("/products?limit=100")).products, before);
execFileSync(process.execPath, ["scripts/reconcile-catalog.mjs", "--apply"], {
  stdio: "pipe",
});
for (const [id, product] of retained)
  assert.deepEqual(
    (await api(`/products/${id}?fields=+metadata,*variants.prices,*images`))
      .product,
    product,
    "Real-product fields changed",
  );
const after = (await api("/products?limit=100")).products;
for (const definition of realProducts) {
  const p = after.find((p) => p.handle === definition.handle);
  assert.ok(p);
  if (!retained.has(p.id)) {
    assert.equal(p.status, "draft");
    assert.ok(p.thumbnail);
    const detail = (
      await api(
        `/products/${p.id}?fields=*variants.prices,*variants.inventory_items.inventory.location_levels`,
      )
    ).product;
    assert.ok(detail.variants.every((v) => v.prices.length === 0));
    assert.ok(
      detail.variants.every((v) =>
        v.inventory_items.every((i) => !i.inventory.location_levels?.length),
      ),
    );
  }
}
for (const p of catalogPlan(before).withdraw) {
  const current = after.find((x) => x.id === p.id);
  assert.equal(current.status, "draft");
  assert.equal(current.metadata.bubbles_catalog_withdrawn, true);
  assert.equal(current.title, p.title);
}
execFileSync(process.execPath, ["scripts/reconcile-catalog.mjs", "--apply"], {
  stdio: "pipe",
});
assert.deepEqual(
  (await api("/products?limit=100")).products,
  after,
  "Second run changed catalog",
);
const key = (await api("/api-keys?type=publishable")).api_keys.find(
  (k) => k.title === "bubbles development",
);
const storeResponse = await fetch(base + "/store/products?limit=100", {
  headers: { "x-publishable-api-key": key.token },
});
assert.equal(storeResponse.status, 200);
const publicProducts = (await storeResponse.json()).products;
for (const p of after.filter(
  (p) =>
    p.metadata?.bubbles_catalog_withdrawn === true ||
    (p.metadata?.bubbles_catalog_created === true && p.status === "draft"),
))
  assert.ok(
    !publicProducts.some((x) => x.id === p.id),
    "Withdrawn/draft product leaked to storefront",
  );
const journal = catalogPlan(before);
assert.equal(catalogPlan(after).create.length, 0);
assert.equal(catalogPlan(after).withdraw.length, 0);
console.log(
  `PASS: dry run read-only; ${retained.size} real products unchanged; ${journal.create.length} missing drafts created with supplied images, no prices/stock; ${journal.withdraw.length} obsolete demos withdrawn; rerun idempotent. Local recovery journals retained.`,
);
