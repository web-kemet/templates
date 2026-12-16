// Isolated pure contract tests: no DB/Redis/network, credentials, native workflow or merchant data.
const test = require("node:test");
const assert = require("node:assert/strict");
const base = "../apps/backend/.medusa/server/src/lib/checkout-persistence/";
const {
  checkoutPersistenceColumns,
  checkoutPersistenceReport,
  allHistorySingleColumnUnique,
} = require(base + "contract.js");
const { checkoutCompletionWorkflowId } = require(base + "workflow-identity.js");
test("workflow reconciliation identity is stable, cart-specific and rejects malformed identities", () => {
  const id = checkoutCompletionWorkflowId("cart_test");
  assert.match(id, /^np_complete_[a-f0-9]{64}$/);
  assert.equal(id, checkoutCompletionWorkflowId("cart_test"));
  assert.notEqual(id, checkoutCompletionWorkflowId("cart_other"));
  for (const cart of ["cart_test/other", "cart_", "user_test", "cart_test?x=1"])
    assert.throws(() => checkoutCompletionWorkflowId(cart));
});
test("partial/composite/invalid/expression/deferred indexes never prove one-cart history", () => {
  const valid = {
    table: "order_cart",
    columns: ["cart_id"],
    unique: true,
    valid: true,
    immediate: true,
    partial: false,
    expression: false,
  };
  assert.equal(
    allHistorySingleColumnUnique([valid], "order_cart", "cart_id"),
    true,
  );
  for (const patch of [
    { partial: true },
    { columns: ["cart_id", "order_id"] },
    { valid: false },
    { unique: false },
    { immediate: false },
    { expression: true },
    { table: "gateway_completion" },
  ])
    assert.equal(
      allHistorySingleColumnUnique(
        [{ ...valid, ...patch }],
        "order_cart",
        "cart_id",
      ),
      false,
    );
});
test("missing native columns are explicit blockers, not empty success", () => {
  const report = checkoutPersistenceReport([], []);
  assert.equal(report.base_schema_compatible, false);
  assert.ok(
    report.missing.some(
      (c) => c.table === "gateway_completion" && c.column === "workflow_id",
    ),
  );
  assert.equal(report.activation_allowed, false);
});
test("matching schema and indexes still do not certify mutation/quote/compensation safety", () => {
  const columns = Object.entries(checkoutPersistenceColumns).flatMap(
    ([table, names]) => names.map((column) => ({ table, column })),
  );
  const report = checkoutPersistenceReport(columns, [
    {
      table: "order_cart",
      columns: ["cart_id"],
      unique: true,
      valid: true,
      immediate: true,
      partial: false,
      expression: false,
    },
  ]);
  assert.equal(report.base_schema_compatible, true);
  assert.equal(report.all_history_unique.native_order_per_cart, true);
  assert.equal(report.mutation_fencing_verified, false);
  assert.equal(report.immutable_quote_consumption_verified, false);
  assert.equal(report.compensation_policy_verified, false);
  assert.equal(report.activation_allowed, false);
});
