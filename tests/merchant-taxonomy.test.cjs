const test = require("node:test"),
  assert = require("node:assert/strict");
const service = require("../apps/backend/.medusa/server/src/lib/merchant-taxonomy.js");
const rev = "a".repeat(64),
  category = {
    kind: "category",
    operation: "create",
    confirm: true,
    revision: rev,
    name: "Çağrı ıİşğçöü",
    handle: "cagri",
    description: "Original text",
    parent_category_id: null,
    rank: 0,
    is_active: false,
    is_internal: false,
  };
test("taxonomy admission denies non-merchant actors before resolving native modules", async () => {
  const scope = {
    resolve() {
      assert.fail("must not touch database");
    },
  };
  for (const actor of [null, "", "cus_test", "api_key", "user_../x"]) {
    await assert.rejects(service.readTaxonomy(scope, actor));
    await assert.rejects(service.writeTaxonomy(scope, actor, category));
  }
  assert.throws(() => service.taxonomyId("prod_test", "category"));
});
test("taxonomy commands are explicit, bounded and project only supported native fields", () => {
  const c = service.taxonomyCommand(category);
  assert.equal(c.name, "Çağrı ıİşğçöü");
  assert.equal(c.category.is_active, false);
  for (const patch of [
    { metadata: { secret: 1 } },
    { kind: "collection" },
    { id: "pcat_extra" },
    { confirm: false },
    { revision: "invalid" },
    { handle: "../../route" },
    { name: "x".repeat(201) },
    { name: "Hidden\u202e" },
    { description: "x".repeat(2001) },
    { is_active: "true" },
    { rank: 0.5 },
    { rank: 10001 },
    { parent_category_id: "prod_wrong" },
    { operation: "assign" },
  ])
    assert.throws(() => service.taxonomyCommand({ ...category, ...patch }));
});
test("assignment preserves exact IDs, rejects duplicates, arbitrary product fields and more than 100 categories", () => {
  const b = {
    kind: "product",
    operation: "assign",
    id: "prod_test",
    confirm: true,
    revision: rev,
    collection_id: null,
    category_ids: ["pcat_z", "pcat_a"],
  };
  assert.deepEqual(service.taxonomyCommand(b).category_ids, [
    "pcat_a",
    "pcat_z",
  ]);
  for (const patch of [
    { category_ids: ["pcat_a", "pcat_a"] },
    { category_ids: Array.from({ length: 101 }, (_, i) => "pcat_" + i) },
    { collection_id: "" },
    { price: 0 },
    { category_ids: ["prod_wrong"] },
    { operation: "update" },
    { category_ids: "pcat_a" },
  ])
    assert.throws(() => service.taxonomyCommand({ ...b, ...patch }));
});
test("delete requires supported kind, revision, explicit confirmation and exact-handle field", () => {
  assert.equal(
    service.taxonomyCommand({
      kind: "collection",
      operation: "delete",
      id: "pcol_test",
      revision: rev,
      confirm: true,
      confirm_handle: "handle",
    }).confirm_handle,
    "handle",
  );
  for (const b of [
    {
      kind: "collection",
      operation: "delete",
      id: "pcol_test",
      revision: rev,
      confirm: true,
    },
    {
      kind: "product",
      operation: "delete",
      id: "prod_test",
      revision: rev,
      confirm: true,
      confirm_handle: "x",
    },
  ])
    assert.throws(() => service.taxonomyCommand(b));
});
test("hierarchy rejects missing parents, cycles, self-parent and cyclic descendants", () => {
  const rows = [
    { id: "pcat_a", parent_category_id: null },
    { id: "pcat_b", parent_category_id: "pcat_a" },
    { id: "pcat_c", parent_category_id: "pcat_b" },
  ];
  assert.doesNotThrow(() =>
    service.validateCategoryParent(rows, "pcat_c", null),
  );
  for (const [id, parent] of [
    ["pcat_a", "pcat_c"],
    ["pcat_a", "pcat_a"],
    ["new", "missing"],
  ])
    assert.throws(() => service.validateCategoryParent(rows, id, parent));
  assert.throws(() =>
    service.validateCategoryParent(
      [
        { id: "a", parent_category_id: "b" },
        { id: "b", parent_category_id: "a" },
      ],
      "a",
      null,
    ),
  );
});
test("hierarchy depth cap covers the moved subtree, not only the new parent chain", () => {
  const rows = Array.from({ length: 32 }, (_, i) => ({
    id: "pcat_" + i,
    parent_category_id: i ? "pcat_" + (i - 1) : null,
  }));
  assert.doesNotThrow(() =>
    service.validateCategoryParent(rows, "pcat_31", "pcat_30"),
  );
  assert.throws(() => service.validateCategoryParent(rows, "new", "pcat_31"));
  const forest = [
    ...rows,
    { id: "pcat_branch", parent_category_id: null },
    { id: "pcat_leaf", parent_category_id: "pcat_branch" },
  ];
  assert.throws(() =>
    service.validateCategoryParent(forest, "pcat_branch", "pcat_30"),
  );
});
