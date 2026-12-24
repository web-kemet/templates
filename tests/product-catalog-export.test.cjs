const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve("apps/backend/package.json"));
const root = "./.medusa/server/src/";
const {
  catalogCsv,
  exportProductCatalog,
  CATALOG_EXPORT_COLUMNS: columns,
} = req(root + "lib/product-catalog-export.js");
const { parseCsv, parseSpreadsheet } = req(
  root + "lib/bulk-import/spreadsheet.js",
);
function product() {
  return {
    id: "prod_one",
    handle: "soap",
    status: "draft",
    title: "صابون Çilek",
    description: 'Line one\nLine "two", safe',
    metadata: { title_en: "Soap", title_ar: "صابون", title_tr: "Çilek sabunu" },
    collection_id: "pcol_one",
    categories: [{ id: "pcat_one", name: "Care" }],
    images: [{ url: "https://example.test/image.webp" }],
    variants: [
      {
        id: "variant_one",
        sku: "SOAP-Ç",
        title: "Small",
        manage_inventory: true,
        allow_backorder: false,
        options: [
          { value: "Small", option: { title: "Size" } },
          { value: "Red", option: { title: "Color" } },
        ],
        price_set: {
          prices: [
            {
              currency_code: "try",
              amount: "7.50",
              price_list_id: null,
              price_rules: [],
            },
            {
              currency_code: "eur",
              amount: "1.234",
              min_quantity: 5,
              price_list_id: "plist_one",
              price_rules: [{ attribute: "region_id", value: "reg_one" }],
            },
          ],
        },
        inventory_items: [
          {
            inventory_item_id: "iitem_one",
            required_quantity: 2,
            inventory: {
              location_levels: [
                {
                  location_id: "sloc_one",
                  stocked_quantity: "12",
                  reserved_quantity: "3",
                },
              ],
            },
          },
        ],
      },
    ],
  };
}
const decode = async (bytes) => {
  const workbook = new (req("exceljs").Workbook)();
  const sheet = await workbook.csv.read(
    require("node:stream").Readable.from([bytes]),
    {
      map: (value) => value,
    },
  );
  const rows = [];
  sheet.eachRow((row) =>
    rows.push(
      Object.fromEntries(
        columns.map((key, i) => [key, String(row.getCell(i + 1).value ?? "")]),
      ),
    ),
  );
  return rows;
};
test("catalog report preserves Unicode, multiline text, options, conditional/multiple prices and distinct stock quantities", async () => {
  const bytes = catalogCsv([product()]);
  assert.equal(bytes.subarray(0, 3).toString("hex"), "efbbbf");
  const [, row] = await decode(bytes);
  assert.equal(row.title, "صابون Çilek");
  assert.equal(row.description, product().description);
  assert.equal(row.title_tr, "Çilek sabunu");
  assert.equal(row.options, "Size: Small\nColor: Red");
  assert.match(row.prices, /TRY: 7.50/);
  assert.match(row.prices, /EUR: 1.234; price_list=plist_one; min=5/);
  assert.match(row.prices, /region_id/);
  assert.match(
    row.stock_levels,
    /units_per_variant=2; location=sloc_one; stocked=12; reserved=3/,
  );
  assert.equal(row.image_urls, "https://example.test/image.webp");
});
test("export is explicitly not accepted as an import template", async () => {
  await assert.rejects(parseSpreadsheet(catalogCsv([product()]), "csv"));
});
test("empty catalog and products without variants are not dropped; formula-like merchant text is neutralized", async () => {
  assert.equal((await decode(catalogCsv([]))).length, 1);
  const p = product();
  p.variants = [];
  p.title = '=HYPERLINK("unsafe")';
  const [, row] = await decode(catalogCsv([p]));
  assert.equal(row.product_id, "prod_one");
  assert.equal(row.variant_id, "");
  assert.ok(row.title.startsWith("'="));
});
test("limits fail without truncation, and missing required relations fail closed", () => {
  assert.throws(() => catalogCsv(Array.from({ length: 51 }, product)));
  const p = product();
  p.variants = Array.from({ length: 201 }, () => product().variants[0]);
  assert.throws(() => catalogCsv([p]));
  const huge = product();
  huge.description = "a".repeat(4 * 1024 * 1024);
  assert.throws(() => catalogCsv([huge]));
  const missing = product();
  delete missing.categories;
  assert.throws(() => catalogCsv([missing]));
});
test("query is bounded and export handler rejects anonymous/customer/machine actors and filters before reading catalog", async () => {
  let calls = 0;
  const scope = {
    resolve: () => ({
      listProducts: async () => [{ id: "prod_one" }],
      listProductVariants: async () => [{ id: "variant_one" }],
      graph: async (query) => {
        calls++;
        assert.equal(query.pagination.take, 51);
        return { data: [product()] };
      },
    }),
  };
  assert.ok((await exportProductCatalog(scope)).length > 0);
  const { GET } = req(root + "api/admin/product-catalog-export/route.js");
  for (const actor of [
    undefined,
    { actor_type: "customer", actor_id: "cus_one" },
    { actor_type: "api-key", actor_id: "key_one" },
  ]) {
    let status = 200;
    await GET(
      { auth_context: actor, scope, query: {} },
      {
        setHeader() {},
        status(v) {
          status = v;
          return this;
        },
        json() {},
      },
    );
    assert.equal(status, 403);
  }
  assert.equal(calls, 1);
  let status = 200,
    body;
  const response = {
    setHeader() {},
    status(v) {
      status = v;
      return this;
    },
    json(v) {
      body = v;
    },
    send(v) {
      body = v;
    },
  };
  await GET(
    {
      auth_context: { actor_type: "user", actor_id: "user_one" },
      scope,
      query: { limit: "1" },
    },
    response,
  );
  assert.equal(status, 400);
  assert.equal(calls, 1);
  status = 200;
  await GET(
    {
      auth_context: { actor_type: "user", actor_id: "user_one" },
      scope,
      query: {},
    },
    response,
  );
  assert.equal(status, 200);
  assert.ok(Buffer.isBuffer(body));
});

test("preflight rejects oversized catalogs before expensive relation expansion", async () => {
  for (const [productCount, variantCount] of [
    [51, 1],
    [1, 201],
  ]) {
    const scope = {
      resolve: () => ({
        listProducts: async (_filters, config) => {
          assert.equal(config.take, 51);
          return Array.from({ length: productCount }, () => ({
            id: "prod_one",
          }));
        },
        listProductVariants: async (_filters, config) => {
          assert.equal(config.take, 201);
          return Array.from({ length: variantCount }, () => ({
            id: "variant_one",
          }));
        },
        graph: async () => {
          assert.fail("must reject before graph expansion");
        },
      }),
    };
    await assert.rejects(exportProductCatalog(scope));
  }
});
