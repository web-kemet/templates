const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve("apps/backend/package.json"));
const root = "./.medusa/server/src/";
const { movementRows, generateMovementReport, renderMovementReport } = req(
  root + "lib/merchant-movement-report.js",
);
const { reportQuery } = req(root + "lib/merchant-reports.js");
const Excel = req("exceljs");
const row = (x = {}) => ({
  kind: "capture",
  id: "cap_synthetic",
  event_at: "2026-12-09T01:00:00Z",
  order_id: "order_old",
  display_id: 3,
  currency: "usd",
  order_currency: "usd",
  association_count: "1",
  amount: "0.1",
  ...x,
});
test("movement summary distinguishes event counts from orders and exact amounts from currencies", () => {
  const r = movementRows([
    row(),
    row({ id: "cap_2", amount: "0.2" }),
    row({ kind: "refund", id: "ref_1", amount: "0.05" }),
    row({
      kind: "refund",
      id: "ref_try",
      amount: "100.25",
      currency: "try",
      order_currency: "try",
    }),
  ]);
  assert.deepEqual(r.summary, [
    ["try", "0", "1", "0", "100.25", "-100.25"],
    ["usd", "2", "1", "0.3", "0.05", "0.25"],
  ]);
  assert.equal(r.detail.length, 4);
});
test("missing amounts, negative values, currency mismatch, unsupported kinds and ambiguous/duplicate links fail closed", () => {
  for (const value of [
    row({ amount: null }),
    row({ amount: "-1" }),
    row({ currency: "try" }),
    row({ association_count: 2 }),
    row({ kind: "authorization" }),
    row({ event_at: "invalid" }),
  ])
    assert.throws(() => movementRows([value]));
  assert.throws(() => movementRows([row(), row()]));
  assert.equal(movementRows([row(), row({ kind: "refund" })]).detail.length, 2);
  assert.deepEqual(movementRows([]), { detail: [], summary: [] });
});
function scope(rows) {
  const sql = [];
  const trx = {
    raw(query, bindings) {
      sql.push({ query, bindings });
      return {
        rows: query.startsWith("select transaction_timestamp")
          ? [{ cutoff: new Date("2026-12-10T12:00:00Z") }]
          : query.startsWith("select e.kind")
            ? rows
            : [],
      };
    },
  };
  return { sql, resolve: () => ({ transaction: (fn) => fn(trx) }) };
}
test("query filters movement timestamps with timezone boundaries, not order creation, and pins snapshot/cap", async () => {
  const s = scope([row()]);
  const r = await generateMovementReport(s, {
    dataset: "movements",
    format: "csv",
    timezone: "Europe/Istanbul",
    from: "2026-12-09",
    to: "2026-12-09",
  });
  assert.equal(r.count, 1);
  assert.ok(r.content.toString().includes("order_old"));
  assert.equal(
    s.sql[0].query,
    "set transaction isolation level repeatable read, read only",
  );
  const query = s.sql.find((x) => x.query.startsWith("select e.kind"));
  assert.ok(query.query.includes("e.event_at>=?"));
  assert.ok(!query.query.includes("o.created_at"));
  assert.deepEqual(query.bindings.slice(1), [
    "2026-12-08T21:00:00Z",
    "2026-12-09T21:00:00Z",
    5001,
  ]);
  assert.ok(query.query.includes("union all"));
  assert.ok(query.query.includes("x.deleted_at is null"));
});
test("movement output has explicit contract and formula-safe CSV/typed-string XLSX, including negative period net", async () => {
  const result = {
    cutoff: new Date("2026-12-10T12:00:00Z"),
    range: { preset: "all", timezone: "UTC" },
    count: 1,
    ...movementRows([row({ kind: "refund", id: "=1+1", amount: "12.345" })]),
  };
  const csv = (await renderMovementReport(result, "csv")).toString();
  assert.ok(csv.includes("'=1+1"));
  assert.ok(csv.includes("payment-movements-v1"));
  assert.ok(csv.includes("NOT order counts"));
  assert.ok(csv.includes("bank settlement"));
  const book = new Excel.Workbook();
  await book.xlsx.load(await renderMovementReport(result, "xlsx"));
  assert.deepEqual(
    book.worksheets.map((s) => s.name),
    ["Metadata", "Currency summary", "Movements"],
  );
  assert.equal(
    book.getWorksheet("Movements").getCell("B2").type,
    Excel.ValueType.String,
  );
  assert.equal(
    book.getWorksheet("Currency summary").getCell("F2").value,
    "-12.345",
  );
});
test("movement limits reject rather than truncate and background worker supports over direct limit", async () => {
  const rows = Array.from({ length: 5001 }, (_, i) => row({ id: "cap_" + i }));
  await assert.rejects(
    generateMovementReport(scope(rows), {
      dataset: "movements",
      format: "csv",
    }),
    /too large/,
  );
  const r = await generateMovementReport(
    scope(rows),
    { dataset: "movements", format: "xlsx" },
    true,
  );
  assert.equal(r.count, 5001);
  assert.ok(r.content.length > 1000);
  const max = await generateMovementReport(
    scope(Array.from({ length: 20000 }, (_, i) => row({ id: "cap_" + i }))),
    { dataset: "movements", format: "xlsx" },
    true,
  );
  assert.equal(max.count, 20000);
  await assert.rejects(
    generateMovementReport(
      scope(Array.from({ length: 20001 }, (_, i) => row({ id: "cap_" + i }))),
      { dataset: "movements", format: "csv" },
      true,
    ),
    /too large/,
  );
});
test("only allowlisted dataset values are accepted and legacy accounting remains default", () => {
  assert.equal(reportQuery({ format: "csv" }).dataset, undefined);
  assert.equal(
    reportQuery({ format: "csv", dataset: "movements" }).dataset,
    "movements",
  );
  for (const dataset of ["profit", "", [], {}, "movements/../../"])
    assert.throws(() => reportQuery({ format: "csv", dataset }));
});
