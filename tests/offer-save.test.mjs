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
    readFileSync(
      new URL("../apps/dashboard/lib/" + path + ".ts", import.meta.url),
      "utf8",
    ),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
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
const validation = load("promotion-validation");
const states = load("offer-form-state", {
  "./promotion-validation": validation,
});
const initial = { status: "idle", attempt: 0, values: {}, fields: [] };
class Redirect extends Error {}
const form = (extra = {}) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    locale: "tr",
    operation: "create",
    code: "SAVE_10",
    percentage: "12.50",
    mode: "automatic",
    starts_at: "2027-01-01T10:00",
    ends_at: "2027-01-02T10:00",
    confirm: "yes",
    ...extra,
  }))
    f.set(k, v);
  return f;
};
function fixture(mode = "success", patch = {}) {
  const calls = [];
  const promotion = {
    id: "promo_fixture",
    code: "SAVE_10",
    status: "draft",
    updated_at: "stamp",
    type: "standard",
    is_automatic: true,
    is_tax_inclusive: false,
    limit: null,
    rules: [],
    campaign: null,
    application_method: {
      type: "percentage",
      target_type: "order",
      allocation: "across",
      value: 10,
    },
    ...patch,
  };
  const actions = load("promotion-actions", {
    "./offer-form-state": states,
    "./promotion-validation": validation,
    "node:crypto": require("node:crypto"),
    "@bubbles/locale/merchant": {
      merchantLocale: (v) => (v === "tr" ? v : "en"),
    },
    "next/navigation": {
      redirect: (path) => {
        throw new Redirect(path);
      },
    },
    "next/cache": {
      revalidatePath: (path) => calls.push({ kind: "revalidate", path }),
    },
    "./medusa-admin": {
      requireMerchant: async () => {
        calls.push({ kind: "auth" });
        if (mode === "auth") throw Error("auth");
      },
      admin: async (path, body) => {
        calls.push({ path, body });
        if (!body) return { promotion, count: 1 };
        if (mode === "reject")
          throw Error("synthetic rejected or lost response");
        return path === "/campaigns"
          ? { campaign: { id: "procamp_fixture" } }
          : {};
      },
    },
  });
  return { actions, calls };
}
test("bounded whitelisted retention and linked validation without invalid writes", async () => {
  const f = form({
    code: "x".repeat(100),
    percentage: "101",
    starts_at: "2027-02-30T10:00",
    password: "never echo",
  });
  f.append("mode", "code");
  const state = states.offerFormState(f);
  assert.equal(state.values.code.length, 40);
  assert.ok(!JSON.stringify(state).includes("never echo"));
  for (const field of ["code", "percentage", "starts_at", "ends_at", "mode"])
    assert.ok(state.fields.includes(field));
  const { actions, calls } = fixture();
  const saved = await actions.saveOfferState(initial, f);
  assert.equal(saved.status, "validation");
  assert.deepEqual(calls, [{ kind: "auth" }]);
});
test("authentication before work and retained values on an unconfirmed write", async () => {
  const denied = fixture("auth");
  await assert.rejects(
    () => denied.actions.saveOfferState(initial, form()),
    /auth/,
  );
  assert.equal(denied.calls.length, 1);
  const { actions, calls } = fixture("reject");
  const saved = await actions.saveOfferState(initial, form());
  assert.equal(saved.status, "unconfirmed");
  assert.equal(saved.values.code, "SAVE_10");
  assert.equal(saved.values.mode, "automatic");
  assert.equal(saved.values.starts_at, "2027-01-01T10:00");
  assert.equal(calls.filter((c) => c.body).length, 1);
});
test("native creation stays draft and confirms success through existing redirect", async () => {
  const { actions, calls } = fixture();
  await assert.rejects(
    () => actions.saveOfferState(initial, form()),
    (e) => e instanceof Redirect && e.message === "/tr/discounts?saved=offer",
  );
  const write = calls.find((c) => c.body);
  assert.equal(write.body.status, "draft");
  assert.equal(write.body.application_method.value, 12.5);
  assert.equal(write.body.campaign.starts_at, "2027-01-01T10:00:00.000Z");
});
test("stale, active and advanced edits are refused before dispatch", async () => {
  for (const patch of [
    { updated_at: "new-stamp" },
    { status: "active" },
    { limit: 5 },
  ]) {
    const { actions, calls } = fixture("success", patch);
    const result = await actions.saveOfferState(
      initial,
      form({ operation: "edit", id: "promo_fixture", expected: "stamp" }),
    );
    assert.equal(result.status, "rejected");
    assert.equal(calls.filter((c) => c.body).length, 0);
  }
});
test("activation still requires exact code plus confirmation and returns no editable pricing fields", async () => {
  const f = form({
    operation: "status",
    id: "promo_fixture",
    expected: "stamp",
    status: "active",
    confirm_code: "WRONG",
  });
  const failed = fixture();
  const result = await failed.actions.saveOfferState(initial, f);
  assert.equal(result.status, "rejected");
  assert.deepEqual(Object.keys(result.values), ["confirm_code"]);
  assert.equal(failed.calls.filter((c) => c.body).length, 0);
  const ok = fixture();
  f.set("confirm_code", "SAVE_10");
  await assert.rejects(() => ok.actions.saveOfferState(initial, f), Redirect);
  assert.deepEqual(ok.calls.find((c) => c.body).body, { status: "active" });
});
