const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve("apps/backend/package.json"));
const base = "./.medusa/server/src/";
const {
  customerListQuery,
  customerDetailQuery,
  customerSearchPattern,
  customerOrderView,
  displayRecord,
} = req(base + "lib/merchant-customers.js");
test("customer filters have fixed bounds and reject field/actor/path/query-shape injection", () => {
  assert.deepEqual(customerListQuery({}), { q: "", account: "all", offset: 0 });
  assert.equal(
    customerListQuery({ q: "  ÇİLEK  ", account: "guest", offset: "25" }).q,
    "ÇİLEK",
  );
  for (const raw of [
    { q: ["name"] },
    { q: "x".repeat(81) },
    { q: "bad\u202e" },
    { account: "admin" },
    { offset: "-1" },
    { offset: "26" },
    { offset: "10025" },
    { fields: "metadata" },
    { actor_id: "user_other" },
  ])
    assert.throws(() => customerListQuery(raw));
  assert.deepEqual(
    customerDetailQuery({ address_offset: "25", order_offset: "20" }),
    { address_offset: 25, order_offset: 20 },
  );
  for (const raw of [
    { order_offset: "1" },
    { address_offset: "10001" },
    { customer_id: "cus_other" },
  ])
    assert.throws(() => customerDetailQuery(raw));
});
test("literal wildcard search folds Turkish I safely without interpreting wildcard or backslash", () => {
  assert.equal(
    customerSearchPattern("ÇİLEK_100%\\"),
    "%" + "çilek\\_100\\%\\\\" + "%",
  );
  assert.equal(customerSearchPattern("Iıİi"), "%iiii%");
  assert.equal(customerSearchPattern("x' OR 1=1 --"), "%x' or 1=1 --%");
});
test("display projection caps by code point, removes invisible controls, preserves original and never leaks extra fields", () => {
  const row = {
    first_name: "😀😀😀😀\u202e",
    metadata: "PRIVATE",
    email: "private",
  };
  const out = displayRecord(row, { first_name: 3 });
  assert.deepEqual(out, { first_name: "😀😀😀", display_shortened: true });
  assert.equal(row.first_name, "😀😀😀😀\u202e");
  assert.ok(!("metadata" in out));
  assert.throws(() => displayRecord({ name: {} }, { name: 20 }));
});
test("native accounting is exact, absent or invalid values become unavailable, never invented zero", () => {
  const row = {
    id: "order_test",
    summary_id: "summary_test",
    currency_code: "usd",
    current_order_total: "9007199254740993.00000000000000000001",
    paid_total: "0",
    refunded_total: "0",
  };
  assert.equal(
    customerOrderView(row).accounting.current_order_total,
    row.current_order_total,
  );
  assert.equal(customerOrderView(row).accounting.paid_total, "0");
  for (const changes of [
    { summary_id: null },
    { paid_total: null },
    { refunded_total: "NaN" },
    { currency_code: "unknown" },
  ])
    assert.equal(customerOrderView({ ...row, ...changes }).accounting, null);
});
test("anonymous/customer/machine actors and malformed requests fail before database access", async () => {
  for (const route of [
    "api/admin/merchant-customers/route.js",
    "api/admin/merchant-customers/[id]/route.js",
  ]) {
    const { GET } = req(base + route);
    for (const auth_context of [
      undefined,
      { actor_type: "customer", actor_id: "cus_test" },
      { actor_type: "api-key", actor_id: "user_test" },
      { actor_type: "user", actor_id: "bad" },
    ]) {
      const res = {
        headers: {},
        setHeader(k, v) {
          this.headers[k] = v;
        },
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
          query: {},
          params: { id: "cus_test" },
          scope: {
            resolve() {
              throw Error("No service access");
            },
          },
        },
        res,
      );
      assert.equal(res.code, 403);
      assert.equal(res.headers["Cache-Control"], "private, no-store");
    }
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
        auth_context: { actor_type: "user", actor_id: "user_test" },
        query: { fields: "password_hash" },
        params: { id: "cus_test" },
        scope: {
          resolve() {
            throw Error("No service access");
          },
        },
      },
      res,
    );
    assert.equal(res.code, 400);
  }
});
test("customer edit commands reject protected fields, missing confirmation, stale-token shapes and ambiguous deletions", () => {
  const { customerEditCommand: parse } = req(
    base + "lib/merchant-customer-editor.js",
  );
  const profile = {
    operation: "profile",
    revision: "a".repeat(64),
    confirm: true,
    first_name: " Çağrı ",
    last_name: "Şen",
    company_name: "",
    phone: "",
  };
  assert.equal(parse(profile).values.first_name, "Çağrı");
  for (const patch of [
    { email: "other@example.test" },
    { has_account: false },
    { metadata: {} },
    { password: "secret" },
    { accepts_marketing: true },
    { confirm: false },
    { revision: "stale" },
    { first_name: "x".repeat(201) },
    { phone: "x\nvalue" },
  ])
    assert.throws(() => parse({ ...profile, ...patch }));
  const deletion = {
    operation: "address_delete",
    revision: "b".repeat(64),
    confirm: true,
    address_id: "cuaddr_fixture",
    confirm_address_id: "cuaddr_fixture",
  };
  assert.equal(parse(deletion).address_id, "cuaddr_fixture");
  assert.throws(() =>
    parse({ ...deletion, confirm_address_id: "cuaddr_other" }),
  );
  assert.throws(() => parse({ ...deletion, is_default_shipping: true }));
});
