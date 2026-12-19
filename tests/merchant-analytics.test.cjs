const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve("apps/backend/package.json"));
const { analyticsBreakdown } = req(
  "./.medusa/server/src/lib/merchant-analytics.js",
);
const row = (date, currency, status, amount) => [
  "order_fixture",
  "1",
  date,
  status,
  currency,
  amount,
  amount,
  "0",
  "0",
];
test("analytics preserves exact per-currency amounts, cancellations and local calendar boundaries", () => {
  const result = analyticsBreakdown(
    [
      row("2026-12-08T21:01:00Z", "usd", "canceled", "0.1"),
      row("2026-12-09T20:59:59Z", "usd", "pending", "0.2"),
      row(
        "2026-12-09T21:00:00Z",
        "usd",
        "completed",
        "9007199254740993.00000000000000000001",
      ),
      row("2026-12-09T10:00:00Z", "try", "pending", "10.25"),
    ],
    "Europe/Istanbul",
  );
  assert.deepEqual(result.daily, [
    {
      date: "2026-12-09",
      currency: "try",
      orders: 1,
      totals: ["10.25", "10.25", "0", "0"],
    },
    {
      date: "2026-12-09",
      currency: "usd",
      orders: 2,
      totals: ["0.3", "0.3", "0", "0"],
    },
    {
      date: "2026-12-10",
      currency: "usd",
      orders: 1,
      totals: [
        "9007199254740993.00000000000000000001",
        "9007199254740993.00000000000000000001",
        "0",
        "0",
      ],
    },
  ]);
  assert.deepEqual(result.statuses, [
    { status: "canceled", count: 1 },
    { status: "completed", count: 1 },
    { status: "pending", count: 2 },
  ]);
});
test("analytics uses actual DST calendar days and returns honest empty breakdowns", () => {
  assert.deepEqual(analyticsBreakdown([], "UTC"), { daily: [], statuses: [] });
  const result = analyticsBreakdown(
    [
      row("2026-11-01T05:30:00Z", "usd", "pending", "1"),
      row("2026-11-01T06:30:00Z", "usd", "pending", "2"),
    ],
    "America/New_York",
  );
  assert.equal(result.daily.length, 1);
  assert.equal(result.daily[0].date, "2026-11-01");
  assert.equal(result.daily[0].orders, 2);
  assert.equal(result.daily[0].totals[1], "3");
  assert.throws(() => analyticsBreakdown([], "Invalid/Zone"));
});

test("relative analytics presets pin the same calendar dates for both independent snapshots", async (t) => {
  const accounting = req("./.medusa/server/src/lib/merchant-reports.js");
  const movement = req("./.medusa/server/src/lib/merchant-movement-report.js");
  const { merchantAnalytics } = req(
    "./.medusa/server/src/lib/merchant-analytics.js",
  );
  const range = {
    timezone: "Europe/Istanbul",
    preset: "today",
    from: "2026-12-09",
    to: "2026-12-09",
    start: "2026-12-08T21:00:00.000Z",
    end: "2026-12-09T21:00:00.000Z",
  };
  t.mock.method(accounting, "readAccountingSnapshot", async () => ({
    cutoff: new Date("2026-12-09T20:59:59Z"),
    range,
    detail: [],
    summary: [],
    count: 0,
  }));
  let received;
  t.mock.method(movement, "readMovementSnapshot", async (_scope, query) => {
    received = query;
    return { cutoff: new Date("2026-12-09T21:00:01Z"), summary: [], count: 0 };
  });
  const result = await merchantAnalytics(
    {},
    { preset: "today", timezone: "Europe/Istanbul", format: "csv" },
  );
  assert.equal(received.preset, "custom");
  assert.equal(received.from, "2026-12-09");
  assert.equal(received.to, "2026-12-09");
  assert.equal(received.timezone, "Europe/Istanbul");
  assert.notEqual(
    result.accounting.generated_at,
    result.movements.generated_at,
  );
  assert.deepEqual(result.range, range);
  assert.equal(result.limit, 5000);
});

test("all-history analytics forwards only string-valued filters", async (t) => {
  const accounting = req("./.medusa/server/src/lib/merchant-reports.js");
  const movement = req("./.medusa/server/src/lib/merchant-movement-report.js");
  const { merchantAnalytics } = req(
    "./.medusa/server/src/lib/merchant-analytics.js",
  );
  t.mock.method(accounting, "readAccountingSnapshot", async () => ({
    cutoff: new Date(),
    range: { preset: "all", timezone: "UTC" },
    detail: [],
    summary: [],
    count: 0,
  }));
  t.mock.method(movement, "readMovementSnapshot", async (_scope, query) => {
    assert.doesNotThrow(() => accounting.reportQuery(query));
    assert.equal(Object.hasOwn(query, "from"), false);
    assert.equal(Object.hasOwn(query, "to"), false);
    return { cutoff: new Date(), summary: [], count: 0 };
  });
  await merchantAnalytics(
    {},
    { preset: "all", timezone: "UTC", format: "csv" },
  );
});
