const test = require("node:test");
const assert = require("node:assert/strict");
const {
  reportRange,
  REPORT_PRESETS,
} = require("../packages/reporting/index.cjs");
const now = "2026-01-01T00:30:00Z";
test("presets use selected timezone calendar, not server timezone or fixed 24h duration", () => {
  const ny = reportRange(
    { preset: "today", timezone: "America/New_York" },
    now,
  );
  assert.equal(ny.from, "2025-12-31");
  assert.equal(ny.start, "2025-12-31T05:00:00Z");
  const tr = reportRange({ preset: "today", timezone: "Europe/Istanbul" }, now);
  assert.equal(tr.from, "2026-01-01");
  assert.equal(tr.start, "2025-12-31T21:00:00Z");
  assert.equal(
    reportRange({ preset: "previous-month" }, now).from,
    "2025-12-01",
  );
  assert.equal(reportRange({ preset: "previous-month" }, now).to, "2025-12-31");
  assert.equal(reportRange({ preset: "last7" }, now).from, "2025-12-26");
  assert.equal(reportRange({ preset: "last30" }, now).from, "2025-12-03");
  assert.equal(reportRange({ preset: "ytd" }, now).from, "2026-01-01");
  assert.equal(reportRange({ preset: "yesterday" }, now).to, "2025-12-31");
  for (const preset of REPORT_PRESETS.filter((p) => p !== "custom"))
    assert.ok(reportRange({ preset }, now));
});
test("DST spring and fall select whole local days of 23 and 25 hours", () => {
  for (const [date, hours] of [
    ["2026-03-08", 23],
    ["2026-11-01", 25],
  ]) {
    const r = reportRange(
      { from: date, to: date, timezone: "America/New_York" },
      now,
    );
    assert.equal((Date.parse(r.end) - Date.parse(r.start)) / 3600000, hours);
  }
  const london = reportRange(
    { from: "2026-03-29", to: "2026-03-29", timezone: "Europe/London" },
    now,
  );
  assert.equal(london.start, "2026-03-29T00:00:00Z");
  assert.equal(london.end, "2026-03-29T23:00:00Z");
});
test("leap month, year and non-hour timezone boundaries are exact", () => {
  const feb = reportRange({ preset: "previous-month" }, "2024-03-31T12:00:00Z");
  assert.equal(feb.from, "2024-02-01");
  assert.equal(feb.to, "2024-02-29");
  const np = reportRange(
    { from: "2026-01-01", to: "2026-01-01", timezone: "Asia/Kathmandu" },
    now,
  );
  assert.equal(np.start, "2025-12-31T18:15:00Z");
  const midnight = reportRange(
    { from: "2018-11-04", to: "2018-11-04", timezone: "America/Sao_Paulo" },
    now,
  );
  assert.equal(midnight.start, "2018-11-04T03:00:00Z");
});
test("invalid, reversed, skipped, annotated and conflicting filters reject", () => {
  for (const q of [
    { from: "2026-02-30", to: "2026-03-01" },
    { from: "2026-02-01" },
    { from: "0000-01-01", to: "0000-01-01" },
    { from: "2026-03-02", to: "2026-03-01" },
    { from: "2011-12-30", to: "2011-12-30", timezone: "Pacific/Apia" },
    { timezone: "+03:00" },
    { timezone: "Invalid/Zone" },
    { timezone: "Europe/Istanbul[foo]" },
    { preset: "forever" },
    { preset: ["today"] },
    { preset: "today", from: "2026-01-01", to: "2026-01-02" },
    { unknown: "x" },
  ])
    assert.throws(() => reportRange(q, now), JSON.stringify(q));
});
test("all history has no invented lower date and legacy UTC custom filters remain compatible", () => {
  assert.deepEqual(reportRange({ format: "xlsx" }, now), {
    preset: "all",
    timezone: "UTC",
  });
  assert.deepEqual(
    reportRange(
      { preset: "all", from: "", to: "", timezone: "Europe/Istanbul" },
      now,
    ),
    { preset: "all", timezone: "Europe/Istanbul" },
  );
  const r = reportRange({ from: "2026-12-01", to: "2026-12-09" }, now);
  assert.equal(r.start, "2026-12-01T00:00:00Z");
  assert.equal(r.end, "2026-12-10T00:00:00Z");
});
test("preview download pins dates even across midnight while direct relative API queries roll forward", () => {
  const original = reportRange(
    { preset: "today", timezone: "Europe/Istanbul" },
    "2026-12-09T20:59:00Z",
  );
  const pinned = reportRange(
    {
      preset: "custom",
      from: original.from,
      to: original.to,
      timezone: original.timezone,
    },
    "2026-12-09T21:01:00Z",
  );
  assert.equal(pinned.start, original.start);
  assert.notEqual(
    reportRange(
      { preset: "today", timezone: "Europe/Istanbul" },
      "2026-12-09T21:01:00Z",
    ).start,
    original.start,
  );
});
