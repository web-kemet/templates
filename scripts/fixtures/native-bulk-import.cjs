// Disposable schema runner only: real native catalog/inventory workflows, no existing merchant DB.
const assert = require("node:assert/strict");
const {
  Modules,
  ContainerRegistrationKeys,
} = require("@medusajs/framework/utils");
const {
  createSalesChannelsWorkflow,
  createStockLocationsWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateStoresWorkflow,
} = require("@medusajs/medusa/core-flows");
exports.default = async function ({ container }) {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  assert.equal(process.env.CHECKOUT_NATIVE_PROBE_DIR, process.cwd());
  const root = process.env.CHECKOUT_MERCHANT_MODULE_ROOT;
  const service = require(root + "/lib/bulk-import/service.js");
  const sheet = require(root + "/lib/bulk-import/spreadsheet.js");
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION),
    actor = "user_importSynthetic";
  const {
    result: [channel],
  } = await createSalesChannelsWorkflow(container).run({
    input: { salesChannelsData: [{ name: "Import synthetic channel" }] },
  });
  const {
    result: [location],
  } = await createStockLocationsWorkflow(container).run({
    input: { locations: [{ name: "Import synthetic shipping point" }] },
  });
  await linkSalesChannelsToStockLocationWorkflow(container).run({
    input: { id: location.id, add: [channel.id] },
  });
  const stores = container.resolve(Modules.STORE);
  let [store] = await stores.listStores();
  if (!store)
    store = await stores.createStores({ name: "Synthetic import store" });
  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: store.id },
      update: {
        default_sales_channel_id: channel.id,
        supported_currencies: [{ currency_code: "usd", is_default: true }],
      },
    },
  });
  const fulfillment = container.resolve(Modules.FULFILLMENT);
  if (!(await fulfillment.listShippingProfiles({ type: "default" })).length)
    await fulfillment.createShippingProfiles({
      name: "Default",
      type: "default",
    });
  const row = (handle, sku, value = "Small", stock = "3") => [
    handle,
    "Synthetic soap",
    "صابون تجريبي",
    "Description, no invented claims",
    "وصف تجريبي",
    "Size",
    value,
    sku,
    "usd",
    "7.50",
    stock,
    "",
    "",
  ];
  const bytes = (rs) =>
    Buffer.from(sheet.csvDownload([[...sheet.COLUMNS], ...rs]));
  const products = container.resolve(Modules.PRODUCT);
  const category = await products.createProductCategories({
    name: "Import category",
    handle: "import-category",
  });
  const collection = await products.createProductCollections({
    title: "Import collection",
    handle: "import-collection",
  });
  const originalRows = [
    row("bulk-native-one", "BULK-NATIVE-S"),
    row("bulk-native-one", "BULK-NATIVE-L", "Large", "5"),
  ];
  originalRows.forEach((r) => {
    r[11] = category.id;
    r[12] = collection.id;
  });
  const first = await service.previewImport(
    container,
    actor,
    bytes(originalRows),
    "csv",
  );
  assert.equal(first.state, "preview");
  assert.equal(first.product_count, 1);
  assert.equal(
    (await db("product").where({ handle: "bulk-native-one" })).length,
    0,
    "preview is read-only",
  );
  // Preview jobs written before the Turkish extension have no TR keys; preserve their hash/admission.
  const legacy = await db("merchant_import_job")
    .where({ id: first.id })
    .first();
  for (const r of [
    ...legacy.payload.rows,
    ...legacy.payload.products.flatMap((p) => p.rows),
  ]) {
    delete r.title_tr;
    delete r.description_tr;
  }
  first.preview_hash = service.digest({
    payload: legacy.payload,
    setup: legacy.setup,
  });
  await db("merchant_import_job")
    .where({ id: first.id })
    .update({ payload: legacy.payload, preview_hash: first.preview_hash });
  await assert.rejects(() =>
    service.readImport(container, "user_other", first.id),
  );
  await assert.rejects(() =>
    service.confirmImport(
      container,
      actor,
      first.id,
      first.preview_hash,
      false,
    ),
  );
  await assert.rejects(() =>
    service.confirmImport(container, actor, first.id, "f".repeat(64), true),
  );
  const confirms = await Promise.all([
    service.confirmImport(container, actor, first.id, first.preview_hash, true),
    service.confirmImport(container, actor, first.id, first.preview_hash, true),
  ]);
  assert.equal(confirms.length, 2);
  const concurrent = await Promise.all([
    service.processImport(container),
    service.processImport(container),
  ]);
  assert.equal(
    concurrent.filter((r) => r.state === "created").length,
    1,
    JSON.stringify(concurrent),
  );
  await service.processImport(container);
  const complete = await service.readImport(container, actor, first.id);
  assert.equal(complete.state, "complete");
  const product = await db("product")
    .where({ handle: "bulk-native-one" })
    .first();
  assert.equal(product.status, "draft");
  assert.equal(product.collection_id, collection.id);
  const linkedCategory = await db("product_category_product")
    .where({ product_id: product.id, product_category_id: category.id })
    .first();
  assert.ok(linkedCategory);
  assert.equal(product.title, "صابون تجريبي");
  assert.equal(product.metadata.title_en, "Synthetic soap");
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: [
      "sku",
      "manage_inventory",
      "allow_backorder",
      "prices.amount",
      "prices.currency_code",
      "inventory_items.inventory_item_id",
    ],
    filters: { product_id: product.id },
  });
  assert.equal(variants.length, 2);
  for (const v of variants) {
    assert.equal(v.manage_inventory, true);
    assert.equal(v.allow_backorder, false);
    assert.equal(Number(v.prices[0].amount), 7.5);
    assert.equal(v.prices[0].currency_code, "usd");
    const level = await db("inventory_level")
      .where({
        inventory_item_id: v.inventory_items[0].inventory_item_id,
        location_id: location.id,
      })
      .first();
    assert.equal(Number(level.stocked_quantity), v.sku.endsWith("-S") ? 3 : 5);
    assert.equal(Number(level.reserved_quantity), 0);
  }
  // Catalog export must resolve actual Medusa relations, not just mocked graph data.
  const { exportProductCatalog } = require(
    root + "/lib/product-catalog-export.js",
  );
  const beforeExport = await db("inventory_level")
    .select("id", "stocked_quantity", "reserved_quantity")
    .orderBy("id");
  const catalogBytes = await exportProductCatalog(container);
  const workbook = new (require("exceljs").Workbook)();
  const catalogSheet = await workbook.csv.read(
    require("node:stream").Readable.from([catalogBytes]),
    { map: (value) => value },
  );
  const exported = [];
  const headers = catalogSheet.getRow(1).values.slice(1);
  catalogSheet.eachRow((row, index) => {
    if (index > 1)
      exported.push(
        Object.fromEntries(
          headers.map((key, c) => [
            key,
            String(row.getCell(c + 1).value ?? ""),
          ]),
        ),
      );
  });
  const ours = exported.filter((row) => row.product_id === product.id);
  assert.equal(ours.length, 2);
  assert.equal(ours[0].title_en, "Synthetic soap");
  assert.ok(ours.every((row) => row.prices.includes("USD: 7.5")));
  assert.ok(ours.every((row) => row.options.includes("Size:")));
  assert.ok(ours.every((row) => row.stock_levels.includes("reserved=0")));
  assert.ok(ours.every((row) => row.categories.includes(category.id)));
  assert.deepEqual(
    await db("inventory_level")
      .select("id", "stocked_quantity", "reserved_quantity")
      .orderBy("id"),
    beforeExport,
  );
  console.log(
    "Native catalog CSV export PASS: actual variants/options/prices/categories/stock and no inventory writes",
  );
  await service.confirmImport(
    container,
    actor,
    first.id,
    first.preview_hash,
    true,
  );
  await service.processImport(container);
  assert.equal(
    (await db("product").where({ handle: "bulk-native-one" })).length,
    1,
  );
  const duplicate = await service.previewImport(
    container,
    actor,
    bytes([row("bulk-native-one", "BULK-NATIVE-S")]),
    "csv",
  );
  assert.equal(duplicate.state, "invalid");
  assert.ok(duplicate.rows[0].errors.includes("sku_already_exists"));
  await assert.rejects(() =>
    service.confirmImport(
      container,
      actor,
      duplicate.id,
      duplicate.preview_hash,
      true,
    ),
  );
  const stale = await service.previewImport(
    container,
    actor,
    bytes([row("bulk-native-stale", "BULK-STALE")]),
    "csv",
  );
  await db("merchant_import_job")
    .where({ id: stale.id })
    .update({ expires_at: "2020-01-01T00:00:00Z" });
  await assert.rejects(() =>
    service.confirmImport(container, actor, stale.id, stale.preview_hash, true),
  );
  const canceled = await service.previewImport(
    container,
    actor,
    bytes([row("bulk-native-cancel", "BULK-CANCEL")]),
    "csv",
  );
  await service.confirmImport(
    container,
    actor,
    canceled.id,
    canceled.preview_hash,
    true,
  );
  await service.cancelImport(container, actor, canceled.id);
  await service.processImport(container);
  assert.equal(
    (await db("product").where({ handle: "bulk-native-cancel" })).length,
    0,
  );
  // Simulate committed running marker + lost worker before native invocation. No takeover or automatic retry.
  const crash = await service.previewImport(
    container,
    actor,
    bytes([row("bulk-native-crash", "BULK-CRASH")]),
    "csv",
  );
  await service.confirmImport(
    container,
    actor,
    crash.id,
    crash.preview_hash,
    true,
  );
  await db("merchant_import_item")
    .where({ job_id: crash.id })
    .update({ state: "running", started_at: new Date() });
  assert.equal((await service.processImport(container)).state, "idle");
  assert.equal(
    (await db("product").where({ handle: "bulk-native-crash" })).length,
    0,
  );
  await service.cancelImport(container, actor, crash.id);
  // Failure after product creation is retained as review, never treated as successful inventory setup or retried.
  const partial = await service.previewImport(
    container,
    actor,
    bytes([
      row("bulk-native-partial", "BULK-PARTIAL"),
      row("bulk-native-zsuccess", "BULK-ZSUCCESS"),
    ]),
    "csv",
  );
  await service.confirmImport(
    container,
    actor,
    partial.id,
    partial.preview_hash,
    true,
  );
  await db.raw(
    `create function synthetic_import_stock_crash() returns trigger language plpgsql as $$ begin raise exception 'synthetic inventory failure';end $$;create trigger synthetic_import_stock_crash before insert on inventory_level for each row execute function synthetic_import_stock_crash()`,
  );
  assert.equal((await service.processImport(container)).state, "review");
  await db.raw(
    "drop trigger synthetic_import_stock_crash on inventory_level;drop function synthetic_import_stock_crash()",
  );
  assert.equal((await service.processImport(container)).state, "created");
  await service.processImport(container);
  const reviewed = await service.readImport(container, actor, partial.id);
  assert.equal(reviewed.state, "review");
  assert.ok(reviewed.items[0].product_id);
  assert.equal(
    (await db("product").where({ handle: "bulk-native-partial" })).length,
    1,
  );
  const xlsx = await sheet.template("xlsx");
  const xjob = await service.previewImport(container, actor, xlsx, "xlsx");
  assert.equal(xjob.state, "preview");
  await service.confirmImport(
    container,
    actor,
    xjob.id,
    xjob.preview_hash,
    true,
  );
  assert.equal((await service.processImport(container)).state, "created");
  await service.processImport(container);
  const zero = await db("inventory_item").where({ sku: "EXAMPLE-100" }).first();
  assert.equal(
    Number(
      (
        await db("inventory_level")
          .where({ inventory_item_id: zero.id, location_id: location.id })
          .first()
      ).stocked_quantity,
    ),
    0,
  );
  const changed = await service.previewImport(
    container,
    actor,
    bytes([row("bulk-native-changed", "BULK-CHANGED")]),
    "csv",
  );
  await service.confirmImport(
    container,
    actor,
    changed.id,
    changed.preview_hash,
    true,
  );
  const existing = await products.createProducts({
    title: "Existing independently created product",
    handle: "bulk-native-changed",
    status: "draft",
  });
  assert.equal((await service.processImport(container)).state, "rejected");
  await service.processImport(container);
  assert.equal(
    (await products.retrieveProduct(existing.id)).title,
    "Existing independently created product",
  );
  // Real Turkish-labeled supplier list: no EN/AR relabeling, exact currency/stock, Unicode SKU.
  const trActor = "user_importTurkish";
  const trCsv = Buffer.from(
    "Ürün Adı;Stok Kodu;Para Birimi;Fiyat;Stok Miktarı;Açıklama\nÇilek sabunu;ÇİLEK-ŞĞÜ-100;USD;7,50;4;Özgün açıklama ıİşğçöü\n",
  );
  const trJob = await service.previewImport(container, trActor, trCsv, "csv");
  assert.equal(trJob.state, "preview");
  assert.equal(trJob.rows[0].title_tr, "Çilek sabunu");
  assert.equal(trJob.rows[0].title_en, "");
  assert.equal(trJob.rows[0].price, "7.50");
  await service.confirmImport(
    container,
    trActor,
    trJob.id,
    trJob.preview_hash,
    true,
  );
  assert.equal((await service.processImport(container)).state, "created");
  await service.processImport(container);
  const trResult = await service.readImport(container, trActor, trJob.id);
  assert.equal(trResult.state, "complete");
  const trProduct = await products.retrieveProduct(
    trResult.items[0].product_id,
  );
  assert.equal(trProduct.title, "Çilek sabunu");
  assert.equal(trProduct.status, "draft");
  assert.equal(trProduct.metadata.title_tr, "Çilek sabunu");
  assert.equal(trProduct.metadata.title_ar, "");
  assert.equal(trProduct.metadata.title_en, "");
  assert.equal(trProduct.metadata.bulk_import_language, "tr");
  const trVariant = await db("product_variant")
    .where({ product_id: trProduct.id })
    .first();
  assert.equal(trVariant.sku, "ÇİLEK-ŞĞÜ-100");
  const trItem = await db("inventory_item")
    .where({ sku: trVariant.sku })
    .first();
  assert.equal(
    Number(
      (
        await db("inventory_level")
          .where({ inventory_item_id: trItem.id, location_id: location.id })
          .first()
      ).stocked_quantity,
    ),
    4,
  );
  const trReadiness = await require(
    root + "/lib/product-readiness.js",
  ).productReadiness(container, trProduct.id);
  assert.equal(
    trReadiness.checks.find((c) => c.code === "content").pass,
    false,
  );
  const duplicateTr = await service.previewImport(
    container,
    trActor,
    Buffer.from(trCsv.toString().replace("ÇİLEK-ŞĞÜ-100", "çilek-şğü-100")),
    "csv",
  );
  assert.equal(duplicateTr.state, "invalid");
  assert.ok(duplicateTr.rows[0].errors.includes("sku_already_exists"));
  const disabledCurrency = await service.previewImport(
    container,
    trActor,
    Buffer.from(
      trCsv
        .toString()
        .replace("ÇİLEK-ŞĞÜ-100", "BAŞKA-100")
        .replace(";USD;", ";TL;"),
    ),
    "csv",
  );
  assert.equal(disabledCurrency.state, "invalid");
  assert.ok(disabledCurrency.rows[0].errors.includes("currency_not_enabled"));
  console.log(
    "Turkish import native acceptance PASS: supplier headers/semicolon/decimal comma -> native Turkish-source draft, preserved SKU and initial stock; no fake translations; duplicate Unicode SKU and unconfigured TRY rejected",
  );
  for (let i = 0; i < 10; i++)
    await assert.rejects(() =>
      service.previewImport(
        container,
        "user_importRate",
        Buffer.from("invalid"),
        "csv",
      ),
    );
  await assert.rejects(
    () =>
      service.previewImport(
        container,
        "user_importRate",
        bytes([row("never-created", "NEVER-CREATED")]),
        "csv",
      ),
    /Daily upload limit/,
  );
  await assert.rejects(
    db("merchant_import_audit").where({ job_id: first.id }).del(),
  );
  // Exercise the registered job's expiry/redaction path, not just the processing helper.
  await db("merchant_import_job")
    .where({ id: stale.id })
    .update({ created_at: "2020-01-01T00:00:00Z" });
  await require(root + "/jobs/bulk-product-import.js").default(container);
  const expired = await service.readImport(container, actor, stale.id);
  assert.equal(expired.state, "expired");
  assert.equal(expired.rows.length, 0);
  const response = {
    statusCode: 200,
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(n) {
      this.statusCode = n;
      return this;
    },
    json(v) {
      this.body = v;
      return this;
    },
    send(v) {
      this.body = v;
      return this;
    },
  };
  await require(root + "/api/admin/product-imports/[id]/results/route.js").GET(
    {
      scope: container,
      auth_context: { actor_type: "user", actor_id: actor },
      params: { id: first.id },
    },
    response,
  );
  assert.equal(response.statusCode, 200);
  assert.ok(response.body.includes("draft_created"));
  assert.equal(response.headers["Cache-Control"], "private, no-store");
  assert.equal(response.headers["X-Content-Type-Options"], "nosniff");
  const { Migration20261219170100 } = require(
    root + "/modules/payment-ledger/migrations/Migration20261219170100.js",
  );
  const down = new Migration20261219170100();
  await down.down();
  for (const sql of down.getQueries()) await assert.rejects(db.raw(sql));
  await assert.rejects(db.raw("truncate merchant_import_audit"));
  console.log(
    "Bulk import native acceptance PASS: real template/parser -> actor-owned preview -> confirmed concurrent-safe job -> native draft product/variants/prices + initial stock; duplicates/expiry/cancel/partial failure/crash no-retry and audit protection; existing product unchanged",
  );
};
