// Fresh guarded disposable schema only; no merchant database or live provider.
const assert = require("node:assert/strict");
const { Modules } = require("@medusajs/framework/utils");
exports.default = async function ({ container }) {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  assert.equal(process.env.CHECKOUT_NATIVE_PROBE_DIR, process.cwd());
  const service = require(
      process.env.CHECKOUT_MERCHANT_MODULE_ROOT + "/lib/merchant-taxonomy.js",
    ),
    actor = "user_taxonomyFixture",
    products = container.resolve(Modules.PRODUCT);
  let state = () => service.readTaxonomy(container, actor);
  let current = await state();
  const original = current;
  const base = (kind, operation, extra = {}) => ({
    kind,
    operation,
    confirm: true,
    revision: current.revision,
    ...extra,
  });
  const col = await service.writeTaxonomy(
    container,
    actor,
    base("collection", "create", {
      name: "Çilek koleksiyonu ıİşğçöü",
      handle: "taxonomy-native-fixture",
    }),
  );
  await assert.rejects(
    service.writeTaxonomy(
      container,
      actor,
      base("collection", "create", {
        name: "Retry",
        handle: "taxonomy-native-retry",
      }),
    ),
    (e) => e.status === 409,
  );
  current = await state();
  assert.equal(
    current.collections.find((c) => c.id === col.id).name,
    "Çilek koleksiyonu ıİşğçöü",
  );
  const parent = await service.writeTaxonomy(
    container,
    actor,
    base("category", "create", {
      name: "Ana kategori",
      handle: "taxonomy-parent",
      description: "Özgün açıklama",
      parent_category_id: null,
      rank: 0,
      is_active: false,
      is_internal: false,
    }),
  );
  current = await state();
  const child = await service.writeTaxonomy(
    container,
    actor,
    base("category", "create", {
      name: "Alt kategori",
      handle: "taxonomy-child",
      description: "Child",
      parent_category_id: parent.id,
      rank: 1,
      is_active: true,
      is_internal: false,
    }),
  );
  current = await state();
  await assert.rejects(
    service.writeTaxonomy(
      container,
      actor,
      base("category", "update", {
        id: parent.id,
        name: "Cycle",
        handle: "taxonomy-parent",
        description: "",
        parent_category_id: child.id,
        rank: 0,
        is_active: true,
        is_internal: false,
      }),
    ),
    (e) => e.status === 400,
  );
  await assert.rejects(
    service.writeTaxonomy(
      container,
      actor,
      base("category", "delete", {
        id: parent.id,
        confirm_handle: "taxonomy-parent",
      }),
    ),
    (e) => e.status === 409,
  );
  const product = await products.createProducts({
    title: "Original native taxonomy product",
    handle: "taxonomy-assignment-product",
    status: "draft",
    metadata: { retained: "DO_NOT_ERASE" },
  });
  let productState = await service.readTaxonomy(container, actor, product.id);
  await service.writeTaxonomy(container, actor, {
    kind: "product",
    operation: "assign",
    id: product.id,
    revision: productState.product.revision,
    confirm: true,
    collection_id: col.id,
    category_ids: [child.id],
  });
  productState = await service.readTaxonomy(container, actor, product.id);
  assert.equal(productState.product.collection_id, col.id);
  assert.deepEqual(productState.product.category_ids, [child.id]);
  const loaded = await products.retrieveProduct(product.id, {
    relations: ["categories"],
  });
  assert.equal(loaded.metadata.retained, "DO_NOT_ERASE");
  assert.equal(loaded.title, "Original native taxonomy product");
  assert.equal(loaded.categories[0].id, child.id);
  current = await state();
  assert.equal(
    current.collections.find((c) => c.id === col.id).product_count,
    1,
  );
  await assert.rejects(
    service.writeTaxonomy(
      container,
      actor,
      base("collection", "delete", {
        id: col.id,
        confirm_handle: "taxonomy-native-fixture",
      }),
    ),
    (e) => e.status === 409,
  );
  await assert.rejects(
    service.writeTaxonomy(
      container,
      actor,
      base("category", "delete", {
        id: child.id,
        confirm_handle: "taxonomy-child",
      }),
    ),
    (e) => e.status === 409,
  );
  await service.writeTaxonomy(
    container,
    actor,
    base("category", "update", {
      id: child.id,
      name: "Güncellenmiş alt",
      handle: "taxonomy-child-renamed",
      description: "Updated",
      parent_category_id: null,
      rank: 2,
      is_active: false,
      is_internal: true,
    }),
  );
  const updated = await products.retrieveProductCategory(child.id);
  assert.equal(updated.parent_category_id, null);
  assert.equal(updated.is_internal, true);
  assert.equal(updated.name, "Güncellenmiş alt");
  // Tree/config changes invalidate previously opened product assignment forms.
  await assert.rejects(
    service.writeTaxonomy(container, actor, {
      kind: "product",
      operation: "assign",
      id: product.id,
      revision: productState.product.revision,
      confirm: true,
      collection_id: null,
      category_ids: [],
    }),
    (e) => e.status === 409,
  );
  productState = await service.readTaxonomy(container, actor, product.id);
  await service.writeTaxonomy(container, actor, {
    kind: "product",
    operation: "assign",
    id: product.id,
    revision: productState.product.revision,
    confirm: true,
    collection_id: null,
    category_ids: [],
  });
  current = await state();
  await service.writeTaxonomy(
    container,
    actor,
    base("collection", "update", {
      id: col.id,
      name: "Renamed collection",
      handle: "taxonomy-renamed",
    }),
  );
  current = await state();
  await assert.rejects(
    service.writeTaxonomy(
      container,
      actor,
      base("collection", "delete", { id: col.id, confirm_handle: "wrong" }),
    ),
    (e) => e.status === 409,
  );
  await service.writeTaxonomy(
    container,
    actor,
    base("collection", "delete", {
      id: col.id,
      confirm_handle: "taxonomy-renamed",
    }),
  );
  current = await state();
  await service.writeTaxonomy(
    container,
    actor,
    base("category", "delete", {
      id: child.id,
      confirm_handle: "taxonomy-child-renamed",
    }),
  );
  current = await state();
  await service.writeTaxonomy(
    container,
    actor,
    base("category", "delete", {
      id: parent.id,
      confirm_handle: "taxonomy-parent",
    }),
  );
  const after = await state();
  assert.equal(
    after.collections.some((c) => c.id === col.id),
    false,
  );
  assert.equal(
    after.categories.some((c) => c.id === child.id || c.id === parent.id),
    false,
  );
  assert.equal(after.collections.length, original.collections.length);
  assert.equal(after.categories.length, original.categories.length);
  const extra = await products.createProductCollections(
    Array.from({ length: 500 - after.collections.length }, (_, i) => ({
      title: "Bounded fixture " + i,
      handle: "taxonomy-limit-" + i,
      metadata: { secret: "NEVER_RENDER_TAXONOMY_METADATA" },
    })),
  );
  current = await state();
  assert.equal(current.collections.length, 500);
  assert.ok(
    !JSON.stringify(current).includes("NEVER_RENDER_TAXONOMY_METADATA"),
  );
  await assert.rejects(
    service.writeTaxonomy(
      container,
      actor,
      base("collection", "create", {
        name: "Overflow",
        handle: "taxonomy-overflow",
      }),
    ),
    (e) => e.status === 422,
  );
  const overflow = await products.createProductCollections({
    title: "External overflow",
    handle: "taxonomy-external-overflow",
  });
  await assert.rejects(state(), (e) => e.status === 422);
  await products.softDeleteProductCollections([
    ...extra.map((c) => c.id),
    overflow.id,
  ]);
  console.log(
    "Native merchant taxonomy PASS: native workflow create/edit/reparent/visibility/empty-delete and product assignments; stale commands, duplicate retry, cycles/children/references protected; original product/metadata preserved.",
  );
};
