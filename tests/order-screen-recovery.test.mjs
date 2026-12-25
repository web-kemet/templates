// Actual validation/actions transpiled in-memory; native auth/admin/Next effects are synthetic.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(
  new URL("../apps/backend/package.json", import.meta.url),
);
const ts = require("typescript");
function load(path, deps = {}) {
  const module = { exports: {} };
  const js = ts.transpileModule(
    readFileSync(new URL("../apps/dashboard/" + path, import.meta.url), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  new Function("require", "module", "exports", js)(
    (id) => {
      if (id in deps) return deps[id];
      throw Error("Unexpected dependency: " + id);
    },
    module,
    module.exports,
  );
  return module.exports;
}
const forms = load("lib/order-form-values.ts");
const policy = require("./.medusa/server/src/lib/order-operations/policy.js");
const jsx = (type, props) => ({ type, props });
const initialIdentity = {
  command_id: "a".repeat(32),
  revision: "b".repeat(64),
  password: "SYNTHETIC_SECRET",
  mfa_code: "",
};
function data(values) {
  const f = new FormData();
  for (const [key, value] of Object.entries(values))
    for (const v of Array.isArray(value) ? value : [value])
      f.append(key, String(v));
  return f;
}
function shipment(extra = {}) {
  return data({
    line_item_id: ["ordli_a", "ordli_b"],
    quantity: ["1", "0"],
    ...extra,
  });
}
function physical(action = "request", extra = {}) {
  return data({
    action,
    line_item_id: "ordli_a",
    quantity: "2",
    items: JSON.stringify([{ line_item_id: "ordli_a", quantity: 2 }]),
    restockable_ordli_a: "1",
    damaged_ordli_a: "1",
    ...extra,
  });
}
test("selected shipment preflight excludes zero rows and matches native command constraints", () => {
  const items = forms.selectedShipmentItems(shipment());
  assert.deepEqual(items, [{ line_item_id: "ordli_a", quantity: 1 }]);
  assert.deepEqual(
    policy.partialDispatchCommand({
      ...initialIdentity,
      confirmation: "confirm_selected_items_manually_shipped",
      items,
    }).items,
    items,
  );
  for (const extra of [
    { quantity: ["", "1"] },
    { quantity: ["0", "0"] },
    { quantity: ["1.0", "1"] },
    { quantity: ["1e1", "1"] },
    { quantity: ["-1", "1"] },
    { quantity: ["1000001", "0"] },
    { line_item_id: ["ordli_a", "ordli_a"] },
    { line_item_id: ["invalid", "ordli_b"] },
    { quantity: ["1"] },
  ])
    assert.throws(() => forms.selectedShipmentItems(shipment(extra)));
  const f = shipment();
  f.set("quantity", new File(["1"], "quantity.txt"));
  assert.throws(() => forms.selectedShipmentItems(f));
  assert.throws(() =>
    forms.selectedShipmentItems(
      shipment({
        line_item_id: Array(101).fill("ordli_a"),
        quantity: Array(101).fill("1"),
      }),
    ),
  );
});
test("physical return preflight accepts native-shaped commands and reconciles inspection explicitly", () => {
  for (const action of ["request", "approve", "reject", "inspect"]) {
    const parsed = forms.physicalReturnItems(physical(action));
    const command = {
      ...initialIdentity,
      confirmation: "record_physical_return_no_money_or_stock",
      request_id: "c".repeat(32),
      ...parsed,
    };
    assert.equal(policy.returnCommand(command).action, action);
    assert.equal(parsed.items[0].quantity, 2);
    if (action === "inspect")
      assert.equal(parsed.items[0].restockable + parsed.items[0].damaged, 2);
  }
  const f = physical("inspect");
  f.delete("restockable_ordli_a");
  assert.throws(
    () => forms.physicalReturnItems(f),
    "missing is not silently converted to zero",
  );
  for (const [action, extra] of [
    ["request", { quantity: "" }],
    ["request", { quantity: "1e1" }],
    ["request", { line_item_id: "bad" }],
    ["inspect", { damaged_ordli_a: "0" }],
    ["inspect", { restockable_ordli_a: "-1" }],
    ["approve", { items: "null" }],
    ["approve", { items: "x".repeat(16001) }],
    [
      "approve",
      {
        items: JSON.stringify([
          { line_item_id: "ordli_a", quantity: 2, amount: 1 },
        ]),
      },
    ],
    [
      "approve",
      {
        items: JSON.stringify([
          { line_item_id: "ordli_a", quantity: 2 },
          { line_item_id: "ordli_a", quantity: 2 },
        ]),
      },
    ],
  ])
    assert.throws(() => forms.physicalReturnItems(physical(action, extra)));
  const duplicate = physical();
  duplicate.append("action", "inspect");
  assert.throws(() => forms.physicalReturnItems(duplicate));
});
test("maximum native line counts and identity lengths fit the bounded form transport", () => {
  const items = Array.from({ length: 100 }, (_, i) => ({
    line_item_id: "ordli_" + "a".repeat(97) + String(i).padStart(3, "0"),
    quantity: 1000000,
  }));
  const f = data({ action: "approve", items: JSON.stringify(items) });
  assert.equal(forms.physicalReturnItems(f).items.length, 100);
  assert.equal(
    forms.selectedShipmentItems(
      data({
        line_item_id: items.map((i) => i.line_item_id),
        quantity: items.map((i) => String(i.quantity)),
      }),
    ).length,
    100,
  );
});
class Redirect extends Error {}
function walk(node, out = []) {
  if (!node || typeof node !== "object") return out;
  if (Array.isArray(node)) {
    node.forEach((n) => walk(n, out));
    return out;
  }
  if (typeof node.props?.action === "function") out.push(node.props.action);
  walk(node.props?.children, out);
  return out;
}
async function screen(path, mode = "ok") {
  const calls = [];
  const order = {
    id: "order_fixture",
    order_id: "order_fixture",
    display_id: 42,
    currency_code: "usd",
    revision: "b".repeat(64),
    lifecycle_state: "pending",
    operations: [],
    delivered_at: null,
    lines: [
      {
        id: "ordli_a",
        line_item_id: "ordli_a",
        quantity: "2",
        shipped_quantity: 2,
        title: "Item",
      },
    ],
    shipments: [],
    events: [
      {
        id: "mret_" + "a".repeat(64),
        request_id: "c".repeat(32),
        action: "inspect",
        items: [
          { line_item_id: "ordli_a", quantity: 2, restockable: 1, damaged: 1 },
        ],
        created_at: "2026-12-09T00:00:00Z",
      },
    ],
    restocks: [],
    partial_refunds: [
      { id: "mpfr_" + "a".repeat(64), state: "reserved", amount: "1.00" },
    ],
    financial_command_present: false,
    reviews: [
      {
        id: "moor_" + "a".repeat(32),
        revision: "b".repeat(64),
        kind: "refund",
        state: "review_required",
        created_at: "2026-12-09T00:00:00Z",
      },
    ],
    status: "pending",
    shipped: false,
    amount: "2.00",
    provider_id: "pp_stripe_stripe",
    refund: null,
  };
  if (mode === "existingRefund")
    order.refund = {
      id: "mrf_" + "a".repeat(64),
      state: "reserved",
      kind: "refund",
      outcome: "unknown",
    };
  const deps = {
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "fragment" },
    "node:crypto": require("node:crypto"),
    "@bubbles/locale/merchant": {
      isLocale: (v) => ["en", "ar", "tr"].includes(v),
    },
    "@bubbles/locale/merchant-messages": { message: (_l, key) => key },
    "next/navigation": {
      notFound: () => {
        throw Error("notFound");
      },
      redirect: (path) => {
        throw new Redirect(path);
      },
    },
  };
  const admin = {
    requireMerchant: async () => {
      calls.push({ kind: "auth" });
      if (mode === "unauthorized") throw Error("unauthorized");
    },
    admin: async (path, body) => {
      calls.push({ kind: body ? "write" : "read", path, body });
      if (body) {
        if (mode === "uncertain")
          throw Error("Lost response after possible commit");
        return {
          state:
            mode === "pending"
              ? "reserved"
              : path.includes("deliver")
                ? "delivered"
                : "refunded",
        };
      }
      if (path.includes("refund-preview"))
        return {
          execution_enabled: false,
          execution_available: true,
          refund_revision: order.revision,
          amount: "1.00",
          currency: "usd",
          shipping_refund_minor: "0",
          remaining_minor: "100",
          refund_shipping: false,
          items: [],
        };
      return {
        orders: [order],
        execution_enabled: true,
        restock_execution_enabled: true,
        limit: 100,
      };
    },
  };
  const module = load(
    path,
    new Proxy(deps, {
      has: (_t, key) =>
        key in deps ||
        String(key).includes("components/") ||
        String(key).startsWith("./") ||
        String(key).includes("/lib/"),
      get: (_t, key) => {
        if (key in deps) return deps[key];
        if (String(key).endsWith("/medusa-admin")) return admin;
        if (String(key).endsWith("/order-form-values")) return forms;
        return new Proxy({}, { get: (_t, name) => String(name) });
      },
    }),
  );
  const tree = path.startsWith("components/")
    ? await module.OrderRefundControls({ locale: "tr" })
    : await module.default({
        params: Promise.resolve({ locale: "tr" }),
        searchParams: Promise.resolve({
          order_id: "order_fixture",
          inspection_id: "mret_" + "a".repeat(64),
        }),
      });
  calls.length = 0;
  return {
    actions: walk(tree),
    calls,
    setMode: (next) => {
      mode = next;
    },
  };
}
const common = {
  ...initialIdentity,
  order_id: "order_fixture",
  confirmation: "synthetic-confirmation",
};
const base = "app/[locale]/orders/";
test("actual selected-shipment and return actions refuse malformed selections before native writes", async () => {
  const shipping = await screen(base + "shipments/page.tsx");
  assert.equal(shipping.actions.length, 1);
  await assert.rejects(
    shipping.actions[0](
      data({ ...common, line_item_id: "ordli_a", quantity: "" }),
    ),
    (e) =>
      e instanceof Redirect &&
      e.message === "/tr/orders/shipments?result=reload",
  );
  assert.deepEqual(shipping.calls, [{ kind: "auth" }]);
  const returns = await screen(base + "returns/page.tsx");
  await assert.rejects(
    returns.actions[1](
      data({
        ...common,
        action: "inspect",
        items: JSON.stringify([{ line_item_id: "ordli_a", quantity: 2 }]),
        damaged_ordli_a: "2",
      }),
    ),
    Redirect,
  );
  assert.equal(returns.calls.filter((c) => c.kind === "write").length, 0);
});
test("actual inline order actions authenticate and preserve native command bodies without amounts or alternate accounts", async () => {
  for (const [path, index, extra, expected] of [
    [
      base + "page.tsx",
      0,
      {},
      "/merchant-order-operations/order_fixture/dispatch",
    ],
    [
      base + "page.tsx",
      1,
      { kind: "refund" },
      "/merchant-order-operations/order_fixture",
    ],
    [
      base + "lifecycle/page.tsx",
      0,
      {},
      "/merchant-order-operations/order_fixture/deliver",
    ],
    [
      base + "shipments/page.tsx",
      0,
      { line_item_id: "ordli_a", quantity: "1" },
      "/merchant-order-operations/order_fixture/dispatch-items",
    ],
    [
      base + "reviews/page.tsx",
      0,
      { operation_id: "moor_" + "a".repeat(32), reason: "logistics_followup" },
      "/merchant-order-reviews/moor_" + "a".repeat(32) + "/decision",
    ],
    [
      base + "returns/page.tsx",
      1,
      {
        action: "request",
        line_item_id: "ordli_a",
        quantity: "1",
        request_id: "c".repeat(32),
      },
      "/merchant-returns/order_fixture",
    ],
    [
      base + "returns/page.tsx",
      2,
      { inspection_id: "mret_" + "a".repeat(64) },
      "/merchant-returns/order_fixture/restock",
    ],
    [
      base + "returns/refund-preview/page.tsx",
      0,
      { inspection_id: "mret_" + "a".repeat(64), refund_shipping: "true" },
      "/merchant-returns/order_fixture/refund",
    ],
    [
      "components/order-refund-controls.tsx",
      0,
      { kind: "refund" },
      "/merchant-order-operations/order_fixture/refund",
    ],
  ]) {
    const s = await screen(path);
    assert.ok(s.actions[index], path + " action " + index);
    await assert.rejects(
      s.actions[index](
        data({
          ...common,
          ...extra,
          amount: "999",
          account: "alternate",
          metadata: "never",
        }),
      ),
      Redirect,
    );
    assert.equal(s.calls[0].kind, "auth");
    const writes = s.calls.filter((c) => c.kind === "write");
    assert.equal(writes.length, 1, path);
    assert.equal(writes[0].path, expected);
    assert.equal(writes[0].body.password, "SYNTHETIC_SECRET");
    for (const key of ["amount", "account", "metadata", "provider_id"])
      assert.equal(key in writes[0].body, false, key);
    if (path.includes("refund-preview"))
      assert.equal(writes[0].body.refund_shipping, true);
  }
});
test("uncertain stock and financial responses redirect to history, never replay or expose step-up secrets", async () => {
  for (const [path, index, extra, result] of [
    [base + "lifecycle/page.tsx", 0, {}, "reload"],
    [
      base + "shipments/page.tsx",
      0,
      { line_item_id: "ordli_a", quantity: "1" },
      "reload",
    ],
    [
      base + "returns/page.tsx",
      2,
      { inspection_id: "mret_" + "a".repeat(64) },
      "reload",
    ],
    [
      base + "returns/refund-preview/page.tsx",
      0,
      { inspection_id: "mret_" + "a".repeat(64) },
      "refund_status",
    ],
    [
      "components/order-refund-controls.tsx",
      0,
      { kind: "refund" },
      "refund_reload",
    ],
  ]) {
    const s = await screen(path, "uncertain");
    await assert.rejects(
      s.actions[index](data({ ...common, ...extra })),
      (e) =>
        e instanceof Redirect &&
        e.message.endsWith("result=" + result) &&
        !e.message.includes("SYNTHETIC_SECRET"),
    );
    assert.equal(s.calls.filter((c) => c.kind === "write").length, 1);
  }
});
test("restock success is distinct and pending refunds never claim completed accounting", async () => {
  const s = await screen(base + "returns/page.tsx");
  await assert.rejects(
    s.actions[2](data({ ...common, inspection_id: "mret_" + "a".repeat(64) })),
    (e) => e instanceof Redirect && e.message.endsWith("result=restocked"),
  );
  const pending = await screen(
    base + "returns/refund-preview/page.tsx",
    "pending",
  );
  await assert.rejects(
    pending.actions[0](
      data({ ...common, inspection_id: "mret_" + "a".repeat(64) }),
    ),
    (e) => e instanceof Redirect && e.message.endsWith("result=refund_status"),
  );
});

test("all rendered mutation actions reauthenticate before any parsing or write", async () => {
  for (const path of [
    base + "page.tsx",
    base + "lifecycle/page.tsx",
    base + "shipments/page.tsx",
    base + "reviews/page.tsx",
    base + "returns/page.tsx",
    base + "returns/refund-preview/page.tsx",
    "components/order-refund-controls.tsx",
  ]) {
    const s = await screen(path);
    s.setMode("unauthorized");
    for (const action of s.actions) {
      s.calls.length = 0;
      await assert.rejects(action(new FormData()), /unauthorized/);
      assert.deepEqual(s.calls, [{ kind: "auth" }], path);
    }
  }
});
test("full and partial refund status actions call reconciliation only and never submit a new refund", async () => {
  for (const [path, mode, id, prefix] of [
    [
      "components/order-refund-controls.tsx",
      "existingRefund",
      "mrf_" + "a".repeat(64),
      "/merchant-order-refunds/",
    ],
    [
      base + "returns/page.tsx",
      "ok",
      "mpfr_" + "a".repeat(64),
      "/merchant-partial-refunds/",
    ],
  ]) {
    const s = await screen(path, mode);
    await assert.rejects(
      s.actions[0](
        data({
          ...common,
          refund_id: id,
          confirmation: "read_original_provider_only",
        }),
      ),
      Redirect,
    );
    const writes = s.calls.filter((c) => c.kind === "write");
    assert.equal(writes.length, 1);
    assert.equal(writes[0].path, prefix + id + "/reconcile");
    assert.deepEqual(Object.keys(writes[0].body).sort(), [
      "confirmation",
      "mfa_code",
      "password",
    ]);
  }
});
