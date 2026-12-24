const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve("apps/backend/package.json"));
const root = "./.medusa/server/src/";
const {
  parseSpreadsheet,
  parseCsv,
  template,
  COLUMNS,
  csvDownload,
  checkXlsxZip,
  MAX_FILE_BYTES,
} = req(root + "lib/bulk-import/spreadsheet.js");
const { validateRows } = req(root + "lib/bulk-import/validation.js");
const { boundedParse } = req(root + "lib/bulk-import/parse.js");
const { digest, actorId } = req(root + "lib/bulk-import/service.js");
const Excel = req("exceljs");
const row = () => [
  "sample-soap",
  "Soap",
  "صابون",
  "English",
  "عربي",
  "Size",
  "100 g",
  "SOAP-100",
  "usd",
  "7.50",
  "0",
  "",
  "",
];
test("versioned CSV and XLSX templates roundtrip through actual isolated parser", async () => {
  for (const format of ["csv", "xlsx"]) {
    const b = await template(format);
    const rows = await boundedParse(b, format);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].length, COLUMNS.length);
    assert.ok(rows[0][2].includes("صابون"));
    assert.equal(validateRows(rows).rows[0].errors.length, 0);
  }
});
test("RFC-style UTF-8 CSV handles BOM, quotes, commas and multiline fields without evaluation", async () => {
  const r = row();
  r[3] = 'Merchant, description\nwith "quotes"';
  r[2] = "صابون ıİşğçöü";
  const b = Buffer.from(csvDownload([[...COLUMNS], r]));
  assert.deepEqual(await parseSpreadsheet(b, "csv"), [r]);
  for (const text of ['a,"unterminated', '"a"x,b', 'a"b,c', "a\0b,c"])
    assert.throws(() => parseCsv(text));
  await assert.rejects(parseSpreadsheet(Buffer.from([0xff, 0xfe]), "csv"));
  await assert.rejects(boundedParse(Buffer.alloc(MAX_FILE_BYTES + 1), "csv"));
});
test("strict structure: unknown columns, oversized rows/products and rich/formula cells fail closed", async () => {
  await assert.rejects(
    parseSpreadsheet(Buffer.from("handle,unknown\nthing,1"), "csv"),
  );
  const tooMany = Array.from({ length: 201 }, () => row());
  assert.throws(() => validateRows(tooMany));
  assert.throws(() =>
    validateRows(
      Array.from({ length: 51 }, (_, i) => {
        const r = row();
        r[0] = "p-" + i;
        r[7] = "S-" + i;
        return r;
      }),
    ),
  );
  for (const value of [
    { formula: "1+1", result: 2 },
    { hyperlink: "https://example.test/", text: "x" },
    { richText: [{ text: "x" }] },
    new Date(),
  ]) {
    const w = new Excel.Workbook(),
      s = w.addWorksheet("Products_v1");
    s.addRow([...COLUMNS]);
    s.addRow(row());
    s.getCell("B2").value = value;
    await assert.rejects(
      parseSpreadsheet(Buffer.from(await w.xlsx.writeBuffer()), "xlsx"),
    );
  }
  const amplified = new Excel.Workbook();
  const amplifiedSheet = amplified.addWorksheet("Products_v1");
  amplifiedSheet.addRow([...COLUMNS]);
  for (let i = 0; i < 200; i++) {
    const r = row();
    r[3] = "x".repeat(4000);
    amplifiedSheet.addRow(r);
  }
  await assert.rejects(
    parseSpreadsheet(Buffer.from(await amplified.xlsx.writeBuffer()), "xlsx"),
  );
  const w = new Excel.Workbook();
  w.addWorksheet("Products_v1").addRows([[...COLUMNS], row()]);
  w.addWorksheet("Extra");
  await assert.rejects(
    parseSpreadsheet(Buffer.from(await w.xlsx.writeBuffer()), "xlsx"),
  );
});
test("ZIP gate rejects traversal, external XML references, expansion claims and corruption before workbook parsing", async () => {
  const good = await template("xlsx");
  checkXlsxZip(good);
  assert.throws(() => checkXlsxZip(Buffer.from("not zip")));
  assert.throws(() => checkXlsxZip(Buffer.alloc(MAX_FILE_BYTES + 1)));
  // An unindexed local record must never reach the streaming XLSX reader.
  const eocd = good.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])),
    directoryStart = good.readUInt32LE(eocd + 16);
  const orphanName = Buffer.from("xl/orphan.xml"),
    orphanData = Buffer.from("UNSCANNED_ORPHAN_XML"),
    orphanHeader = Buffer.alloc(30);
  orphanHeader.writeUInt32LE(0x04034b50);
  orphanHeader.writeUInt32LE(orphanData.length, 18);
  orphanHeader.writeUInt32LE(orphanData.length, 22);
  orphanHeader.writeUInt16LE(orphanName.length, 26);
  const orphan = Buffer.concat([orphanHeader, orphanName, orphanData]),
    withOrphan = Buffer.concat([
      good.subarray(0, directoryStart),
      orphan,
      good.subarray(directoryStart),
    ]);
  withOrphan.writeUInt32LE(
    directoryStart + orphan.length,
    eocd + orphan.length + 16,
  );
  assert.equal(checkXlsxZip(withOrphan).includes(orphanData), false);
  assert.equal((await parseSpreadsheet(withOrphan, "xlsx")).length, 1);
  const central = good.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  const bad = Buffer.from(good);
  bad.writeUInt32LE(10 * 1024 * 1024, central + 24);
  assert.throws(() => checkXlsxZip(bad));
  const corruptCrc = Buffer.from(good);
  corruptCrc.writeUInt32LE(
    (corruptCrc.readUInt32LE(central + 16) ^ 1) >>> 0,
    central + 16,
  );
  assert.throws(() => checkXlsxZip(corruptCrc));
  const encrypted = Buffer.from(good);
  encrypted.writeUInt16LE(encrypted.readUInt16LE(central + 8) | 1, central + 8);
  assert.throws(() => checkXlsxZip(encrypted));
  // Build a tiny stored ZIP directly so no parser can normalize away unsafe entry names or XML.
  const zip = (name, text) => {
    const n = Buffer.from(name),
      d = Buffer.from(text),
      local = Buffer.alloc(30),
      c = Buffer.alloc(46),
      end = Buffer.alloc(22);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt32LE(d.length, 18);
    local.writeUInt32LE(d.length, 22);
    local.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50);
    c.writeUInt32LE(d.length, 20);
    c.writeUInt32LE(d.length, 24);
    c.writeUInt16LE(n.length, 28);
    end.writeUInt32LE(0x06054b50);
    end.writeUInt16LE(1, 8);
    end.writeUInt16LE(1, 10);
    end.writeUInt32LE(c.length + n.length, 12);
    end.writeUInt32LE(local.length + n.length + d.length, 16);
    return Buffer.concat([local, n, d, c, n, end]);
  };
  for (const [name, text] of [
    ["../evil.xml", "x"],
    ["xl/externalLinks/externalLink1.xml", "x"],
    ["xl/vbaProject.bin", "x"],
    ["xl/media/image1.png", "x"],
    ["xl/drawings/drawing1.xml", "x"],
    ["xl/a.xml", '<!DOCTYPE x [<!ENTITY p SYSTEM "file:///etc/passwd">]>'],
    [
      "xl/a.rels",
      '<Relationship TargetMode="External" Target="https://example.test"/>',
    ],
  ])
    assert.throws(() => checkXlsxZip(zip(name, text)));
});
test("row validation rejects unsafe identities, precision loss, formulas and ambiguous grouping", () => {
  const good = validateRows([row()]);
  assert.equal(good.products.length, 1);
  assert.deepEqual(good.rows[0].errors, []);
  for (const [index, value, code] of [
    [0, "../x", "invalid_handle"],
    [7, "=IMPORTXML(x)", "invalid_sku"],
    [9, "7.001", "invalid_price_currency"],
    [9, "1e6", "invalid_price_currency"],
    [10, "-1", "invalid_stock_0_to_1000000"],
    [10, "1000001", "invalid_stock_0_to_1000000"],
    [11, "pcat_x|pcat_x", "invalid_category_ids"],
    [12, "other", "invalid_collection_id"],
    [1, "=HYPERLINK(x)", "unsafe_text"],
  ]) {
    const r = row();
    r[index] = value;
    assert.ok(validateRows([r]).rows[0].errors.includes(code), code);
  }
  const other = row();
  other[1] = "Different title";
  assert.ok(
    validateRows([row(), other]).rows[1].errors.includes(
      "inconsistent_product_fields",
    ),
  );
  assert.ok(
    validateRows([row(), row()]).rows[0].errors.includes("duplicate_sku"),
  );
  assert.ok(
    validateRows([row(), row()]).rows[0].errors.includes(
      "duplicate_option_value",
    ),
  );
});
test("download formula neutralization and canonical hashes survive database JSON object key order", () => {
  const csv = csvDownload([
    ["=cmd", " +SUM(A1)", "\t@thing", "-1", "صابون", 'a,"b'],
  ]);
  assert.ok(csv.includes("'=cmd"));
  assert.ok(csv.includes("' +SUM"));
  assert.ok(csv.includes("'\t@thing"));
  assert.ok(csv.includes('a,""b'));
  assert.equal(
    digest({ z: 1, a: { y: 2, x: 3 } }),
    digest({ a: { x: 3, y: 2 }, z: 1 }),
  );
  assert.notEqual(digest({ a: [1, 2] }), digest({ a: [2, 1] }));
  for (const id of [undefined, "customer_x", "user_../x", ""])
    assert.throws(() => actorId(id));
});
test("all import API surfaces reject customer/machine/anonymous actors before touching services", async () => {
  const paths = [
    "api/admin/product-imports/route.js",
    "api/admin/product-imports/[id]/route.js",
    "api/admin/product-imports/template/route.js",
    "api/admin/product-imports/reference/route.js",
    "api/admin/product-imports/[id]/results/route.js",
  ];
  for (const path of paths)
    for (const auth_context of [
      undefined,
      { actor_type: "customer", actor_id: "user_x" },
      { actor_type: "api-key", actor_id: "user_x" },
    ]) {
      const route = req(root + path);
      for (const method of ["GET", "POST"])
        if (route[method]) {
          const res = {
            code: 200,
            setHeader() {},
            status(n) {
              this.code = n;
              return this;
            },
            json() {
              return this;
            },
            send() {
              return this;
            },
          };
          await route[method](
            {
              auth_context,
              params: { id: "imp_" + "a".repeat(32) },
              query: { format: "csv" },
              body: {},
              scope: {
                resolve() {
                  assert.fail("Unauthorized must not resolve services");
                },
              },
            },
            res,
          );
          assert.ok(res.code >= 400);
        }
    }
});
test("Turkish headers, arbitrary order, semicolon CSV and preserved Turkish source/identifiers", async () => {
  const headers = [
    "Stok Miktarı",
    "Fiyat",
    "Ürün Adı",
    "Stok Kodu",
    "Para Birimi",
    "Açıklama",
  ];
  const text =
    headers.join(";") +
    "\r\n1.000;1.234,50;Çilek ve zeytinyağı sabunu;ÇİLEK-ŞĞÜ-100;TL;Özgün açıklama ıİşğçöü\r\n";
  const parsed = validateRows(await boundedParse(Buffer.from(text), "csv"));
  const r = parsed.rows[0];
  assert.deepEqual(r.errors, []);
  assert.equal(r.title_tr, "Çilek ve zeytinyağı sabunu");
  assert.equal(r.description_tr, "Özgün açıklama ıİşğçöü");
  assert.equal(r.title_en, "");
  assert.equal(r.title_ar, "");
  assert.equal(r.sku, "ÇİLEK-ŞĞÜ-100");
  assert.equal(r.price, "1234.50");
  assert.equal(r.stock_quantity, "1000");
  assert.equal(r.currency_code, "try");
  assert.match(r.handle, /^import-[a-f0-9]{24}$/);
  assert.equal(r.option_name, "Seçenek");
  assert.equal(r.option_value, "Standart");
  const { generatedHandle, skuKey } = req(root + "lib/bulk-import/turkish.js");
  assert.equal(r.handle, generatedHandle(r.sku));
  assert.equal(skuKey("IŞIK"), skuKey("ışık"));
  for (const format of ["xlsx", "csv"]) {
    const data = await template(format, "tr");
    const rows = await boundedParse(data, format);
    const t = validateRows(rows).rows[0];
    assert.deepEqual(t.errors, []);
    assert.equal(t.title_tr, "Örnek Sabun");
    assert.equal(t.price, "7.50");
    assert.equal(t.currency_code, "try");
    assert.equal(t.title_ar, "");
  }
});
test("Turkish numeric ambiguity, duplicate aliases, missing currency, unknown data and formulas fail closed", async () => {
  const base = ["Ürün Adı", "Stok Kodu", "Para Birimi", "Fiyat", "Stok"];
  const csv = (headers, values) => Buffer.from(csvDownload([headers, values]));
  for (const [headers, values] of [
    [base, ["Sabun", "SABUN", "TRY", "1.234", "1"]],
    [
      [...base, "SKU"],
      ["Sabun", "SABUN", "TRY", "7,50", "1", "OTHER"],
    ],
    [
      [...base, "Bilinmeyen Alan"],
      ["Sabun", "SABUN", "TRY", "7,50", "1", "x"],
    ],
    [base.filter((h) => h !== "Para Birimi"), ["Sabun", "SABUN", "7,50", "1"]],
    [base, ["Sabun", "SABUN", "TRY", "1,234.50", "1"]],
  ])
    await assert.rejects(parseSpreadsheet(csv(headers, values), "csv"));
  const w = new Excel.Workbook(),
    s = w.addWorksheet("Tedarikçi Ürün Listesi");
  s.addRow(base);
  s.addRow(["Sabun", "SABUN", "TRY", 1234.5, 1]);
  const good = validateRows(
    await parseSpreadsheet(Buffer.from(await w.xlsx.writeBuffer()), "xlsx"),
  ).rows[0];
  assert.equal(good.price, "1234.5");
  assert.equal(good.errors.length, 0);
  s.getCell("D2").value = { formula: "1+1", result: 2 };
  await assert.rejects(
    parseSpreadsheet(Buffer.from(await w.xlsx.writeBuffer()), "xlsx"),
  );
  const zeros = validateRows(
    await parseSpreadsheet(
      csv(base, ["Sabun", "SABUN", "TRY", "0,00", "0"]),
      "csv",
    ),
  );
  assert.equal(zeros.rows[0].errors.length, 0);
});

test("authenticated template route returns downloadable CSV and XLSX for both source languages", async () => {
  const { GET } = req(root + "api/admin/product-imports/template/route.js");
  for (const format of ["csv", "xlsx"]) {
    for (const language of [undefined, "tr"]) {
      const headers = {};
      let body,
        status = 200;
      const res = {
        setHeader(k, v) {
          headers[k] = v;
        },
        status(code) {
          status = code;
          return this;
        },
        json(value) {
          body = value;
          return this;
        },
        send(value) {
          body = value;
          return this;
        },
      };
      await GET(
        {
          query: { format, ...(language ? { language } : {}) },
          scope: {
            resolve: () => ({
              listStores: async () => [
                {
                  supported_currencies: [
                    { currency_code: "try", is_default: true },
                  ],
                },
              ],
            }),
          },
          auth_context: { actor_type: "user", actor_id: "user_templateTest" },
        },
        res,
      );
      assert.equal(status, 200);
      assert.ok(Buffer.isBuffer(body));
      assert.ok(body.length > 0);
      assert.match(headers["Content-Disposition"], /attachment;/);
      assert.match(headers["Cache-Control"], /no-store/);
      const rows = await parseSpreadsheet(body, format);
      assert.ok(rows.length > 0);
      assert.equal(validateRows(rows).rows[0].currency_code, "try");
      assert.deepEqual(validateRows(rows).rows[0].errors, []);
    }
  }
});

test("template examples validate across source languages, formats and currency precision", async () => {
  for (const currency of ["try", "usd", "eur", "bhd"]) {
    for (const language of ["en-ar", "tr"]) {
      for (const format of ["csv", "xlsx"]) {
        const rows = await boundedParse(
          await template(format, language, currency),
          format,
        );
        const result = validateRows(rows).rows[0];
        assert.equal(result.currency_code, currency);
        assert.deepEqual(
          result.errors,
          [],
          `${currency}/${language}/${format}`,
        );
      }
    }
  }
  await assert.rejects(template("csv", "en-ar", "invalid"));
});

test("template route fails closed without merchant or a configured default currency", async () => {
  const { GET } = req(root + "api/admin/product-imports/template/route.js");
  for (const stores of [
    [],
    [{ supported_currencies: [] }],
    [
      {
        supported_currencies: [
          { currency_code: "usd" },
          { currency_code: "try" },
        ],
      },
    ],
  ]) {
    let status = 200;
    await GET(
      {
        query: { format: "csv" },
        auth_context: { actor_type: "user", actor_id: "user_templateTest" },
        scope: { resolve: () => ({ listStores: async () => stores }) },
      },
      {
        setHeader() {},
        status(value) {
          status = value;
          return this;
        },
        json() {},
        send() {
          assert.fail("must not serve a guessed currency");
        },
      },
    );
    assert.equal(status, 400);
  }
  let status = 200;
  await GET(
    { query: { format: "csv" } },
    {
      setHeader() {},
      status(value) {
        status = value;
        return this;
      },
      json() {},
      send() {
        assert.fail("unauthenticated download");
      },
    },
  );
  assert.equal(status, 400);
});
