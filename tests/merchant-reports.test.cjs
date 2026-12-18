const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve("apps/backend/package.json"));
const base = "./.medusa/server/src/";
const {
  reportQuery,
  decimal,
  addDecimal,
  accountingRows,
  orderAccountingReport,
  REPORT_LIMIT,
} = req(base + "lib/merchant-reports.js");
const Excel = req("exceljs");
const row = (overrides = {}) => ({
  id: "order_synthetic",
  display_id: 1,
  created_at: "2026-12-09T10:00:00Z",
  status: "pending",
  currency_code: "usd",
  summary_id: "summary_test",
  original_order_total: "10.25",
  current_order_total: "10.25",
  paid_total: "10.25",
  refunded_total: "0",
  ...overrides,
});
test("report dates are strict UTC inclusive calendar dates, never silently normalized", () => {
  assert.deepEqual(reportQuery({ format: "xlsx" }), {
    from: undefined,
    to: undefined,
    format: "xlsx",
  });
  assert.equal(
    reportQuery({ format: "csv", from: "2024-02-29", to: "2024-03-31" }).to,
    "2024-03-31",
  );
  for (const q of [
    { format: "pdf" },
    { format: "csv", from: "2026-02-30", to: "2026-03-01" },
    { format: "csv", from: "2026-02-01" },
    { format: "csv", from: "2026-03-02", to: "2026-03-01" },
    { format: "csv", timezone: "Europe/Istanbul" },
    { format: ["csv"] },
  ])
    assert.throws(() => reportQuery(q));
});
test("decimal aggregation is exact, supports 20 fractional places and never combines currencies", () => {
  assert.equal(addDecimal("0.1", "0.2"), "0.3");
  assert.equal(
    addDecimal(
      "9007199254740993.00000000000000000001",
      "0.00000000000000000001",
    ),
    "9007199254740993.00000000000000000002",
  );
  assert.equal(addDecimal("1.2", "-1.3"), "-0.1");
  assert.equal(decimal("-0.00"), "0");
  for (const v of [0.1, null, "NaN", "1e3", "Infinity", "1,25"])
    assert.throws(() => decimal(v));
  const data = accountingRows([
    row(),
    row({ id: "order_2", currency_code: "try" }),
    row({ id: "order_3" }),
  ]);
  assert.deepEqual(data.summary, [
    ["try", "1", "10.25", "10.25", "10.25", "0"],
    ["usd", "2", "20.5", "20.5", "20.5", "0"],
  ]);
  assert.throws(() => accountingRows([row({ summary_id: null })]));
  assert.throws(() => accountingRows([row({ paid_total: null })]));
});
function scope(rows) {
  const calls = [];
  const q = {
    leftJoin() {
      return this;
    },
    whereNull() {
      return this;
    },
    where() {
      return this;
    },
    select() {
      return this;
    },
    orderBy() {
      return this;
    },
    limit() {
      return Promise.resolve(rows);
    },
  };
  const trx = () => q;
  trx.raw = async (sql) => {
    calls.push(sql);
    return { rows: [{ cutoff: new Date("2026-12-09T12:00:00Z") }] };
  };
  const db = { transaction: (fn) => fn(trx) };
  return { calls, resolve: () => db };
}
test("CSV/XLSX exports carry exact metadata and explicit text, never formula objects or customer PII", async () => {
  const s = scope([row({ id: '=HYPERLINK("https://example.test")' })]);
  const csv = (await orderAccountingReport(s, { format: "csv" })).toString(
    "utf8",
  );
  assert.ok(csv.includes("order-accounting-v1"));
  assert.ok(csv.includes("'=HYPERLINK"));
  assert.ok(csv.includes("NOT cash movement"));
  assert.ok(!csv.includes("email"));
  assert.equal(
    s.calls[0],
    "set transaction isolation level repeatable read, read only",
  );
  const xlsx = await orderAccountingReport(scope([row({ id: "=1+1" })]), {
    format: "xlsx",
  });
  const book = new Excel.Workbook();
  await book.xlsx.load(xlsx);
  assert.deepEqual(
    book.worksheets.map((s) => s.name),
    ["Metadata", "Currency summary", "Orders"],
  );
  assert.equal(book.getWorksheet("Orders").getCell("A2").value, "=1+1");
  assert.equal(book.getWorksheet("Orders").getCell("F2").value, "10.25");
  assert.equal(
    book.getWorksheet("Orders").getCell("A2").type,
    Excel.ValueType.String,
  );
});
test("oversized history and ambiguous summaries fail closed rather than truncate or double count", async () => {
  await assert.rejects(
    orderAccountingReport(
      scope(
        Array.from({ length: REPORT_LIMIT + 1 }, (_, i) =>
          row({ id: "order_" + i }),
        ),
      ),
      { format: "csv" },
    ),
    /too large/,
  );
  await assert.rejects(
    orderAccountingReport(scope([row(), row()]), { format: "csv" }),
    /Ambiguous/,
  );
});
test("report route rejects anonymous, customer and machine actors before service resolution", async () => {
  const { GET } = req(base + "api/admin/merchant-reports/route.js");
  for (const auth_context of [
    undefined,
    { actor_type: "customer", actor_id: "cus_x" },
    { actor_type: "api-key", actor_id: "user_x" },
    { actor_type: "user", actor_id: "invalid" },
  ]) {
    const res = {
      setHeader() {},
      status(n) {
        this.code = n;
        return this;
      },
      json(v) {
        return v;
      },
    };
    await GET(
      {
        auth_context,
        query: { format: "csv" },
        scope: {
          resolve() {
            throw Error("must not resolve");
          },
        },
      },
      res,
    );
    assert.equal(res.code, 403);
  }
});
