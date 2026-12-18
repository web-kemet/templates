const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve("apps/backend/package.json"));
const root = "./.medusa/server/src/";
test("report job actor gate rejects customer/machine/anonymous before service resolution", async () => {
  for (const path of [
    "api/admin/merchant-report-jobs/route.js",
    "api/admin/merchant-report-jobs/[id]/route.js",
    "api/admin/merchant-report-jobs/[id]/download/route.js",
  ]) {
    const route = req(root + path);
    for (const auth_context of [
      undefined,
      { actor_type: "customer", actor_id: "cus_test" },
      { actor_type: "api-key", actor_id: "user_test" },
      { actor_type: "user", actor_id: "bad" },
    ])
      for (const verb of ["GET", "POST"]) {
        if (!route[verb]) continue;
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
        await route[verb](
          {
            auth_context,
            params: { id: "rpt_" + "a".repeat(32) },
            scope: {
              resolve() {
                throw Error("must not resolve");
              },
            },
            body: {},
          },
          res,
        );
        assert.ok([403, 404, 409].includes(res.code));
      }
  }
});
test("background renderer accepts over 5000 rows in resource-limited worker and caps at 20000", async () => {
  const { generateAccountingReport } = req(root + "lib/merchant-reports.js");
  const row = (i) => ({
    id: "order_" + i,
    display_id: i,
    created_at: "2026-12-09T00:00:00Z",
    status: "pending",
    currency_code: i % 2 ? "usd" : "try",
    summary_id: "summary_" + i,
    original_order_total: "0.1",
    current_order_total: "0.1",
    paid_total: "0.1",
    refunded_total: "0",
  });
  const scope = (n) => {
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
        return Promise.resolve(Array.from({ length: n }, (_, i) => row(i)));
      },
    };
    const trx = () => q;
    trx.raw = () => ({ rows: [{ cutoff: new Date("2026-12-09T12:00:00Z") }] });
    return { resolve: () => ({ transaction: (fn) => fn(trx) }) };
  };
  for (const format of ["csv", "xlsx"]) {
    const r = await generateAccountingReport(scope(5001), { format }, true);
    assert.equal(r.count, 5001);
    assert.ok(r.content.length > 1000);
  }
  const max = await generateAccountingReport(
    scope(20000),
    { format: "xlsx" },
    true,
  );
  assert.equal(max.count, 20000);
  assert.ok(max.content.length > 1000);
  await assert.rejects(
    generateAccountingReport(scope(20001), { format: "csv" }, true),
    /too large/,
  );
});
