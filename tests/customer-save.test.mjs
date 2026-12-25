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
const state = load("customer-form-state");
const initial = { values: {}, fields: [], attempt: 0 };
class Redirect extends Error {}
class AdminError extends Error {
  constructor(status) {
    super("synthetic");
    this.status = status;
  }
}
function form(operation = "profile", extra = {}) {
  const f = new FormData();
  const fields =
    operation === "profile"
      ? state.customerProfileLimits
      : operation === "address_delete"
        ? { confirm_address_id: 107 }
        : state.customerAddressLimits;
  for (const key of Object.keys(fields)) f.set(key, "");
  const defaults = {
    locale: "tr",
    id: "cus_fixture",
    revision: "a".repeat(64),
    operation,
    confirm: "yes",
    first_name: "Çağrı",
    last_name: "عميل",
    phone: "+90 555",
    ...(["address_update", "address_delete"].includes(operation)
      ? { address_id: "cuaddr_fixture" }
      : {}),
    ...(operation === "address_delete"
      ? { confirm_address_id: "cuaddr_fixture" }
      : operation !== "profile"
        ? {
            address_1: "İstiklal Caddesi",
            city: "İstanbul",
            country_code: "tr",
          }
        : {}),
    ...extra,
  };
  for (const [k, v] of Object.entries(defaults)) f.set(k, v);
  return f;
}
function fixture(mode = "ok") {
  const calls = [];
  const actions = load("customer-editor-actions", {
    "./customer-form-state": state,
    "@bubbles/locale/merchant": {
      merchantLocale: (v) => (["en", "ar", "tr"].includes(v) ? v : "en"),
    },
    "./medusa-admin": {
      AdminError,
      requireMerchant: async () => {
        calls.push({ kind: "auth" });
        if (mode === "unauthorized") throw Error("unauthorized");
      },
      admin: async (path, body) => {
        calls.push({ kind: "write", path, body });
        if (typeof mode === "number") throw new AdminError(mode);
        if (mode === "uncertain") throw Error("lost response");
        return { id: "cus_fixture" };
      },
    },
    "next/cache": {
      revalidatePath: (path) => calls.push({ kind: "revalidate", path }),
    },
    "next/navigation": {
      redirect: (path) => {
        throw new Redirect(path);
      },
    },
  });
  return { calls, save: actions.saveCustomer };
}
test("customer recovery bounds fields and excludes protected/arbitrary/file values", () => {
  const f = form("profile", {
    first_name: "x".repeat(201),
    password: "NEVER_ECHO",
    email: "NEVER_ECHO",
    metadata: "NEVER_ECHO",
    revision: "a".repeat(65),
  });
  f.append("last_name", "duplicate");
  f.set("phone", new File(["NEVER_ECHO"], "secret.txt"));
  const r = state.customerFormValues(f);
  for (const key of ["first_name", "last_name", "phone", "revision"])
    assert.ok(r.fields.includes(key), key);
  assert.equal(r.values.first_name.length, 200);
  assert.equal(r.values.phone, "");
  assert.equal(JSON.stringify(r).includes("NEVER_ECHO"), false);
});
test("customer fields match native limits and valid commands for all operations", () => {
  const native = require("./.medusa/server/src/lib/merchant-customer-editor.js");
  const {
    addressFields,
  } = require("./.medusa/server/src/lib/merchant-customers.js");
  assert.deepEqual(state.customerAddressLimits, addressFields);
  for (const operation of [
    "profile",
    "address_create",
    "address_update",
    "address_delete",
  ]) {
    const result = state.customerFormValues(form(operation));
    assert.deepEqual(result.fields, []);
    const { id, ...body } = result.values;
    assert.equal(
      native.customerEditCommand({ ...body, confirm: true }).operation,
      operation,
    );
  }
  for (const [key, max] of Object.entries(state.customerProfileLimits)) {
    const { id, ...body } = state.customerFormValues(
      form("profile", { [key]: "x".repeat(max) }),
    ).values;
    assert.doesNotThrow(() =>
      native.customerEditCommand({ ...body, confirm: true }),
    );
    assert.throws(() =>
      native.customerEditCommand({
        ...body,
        [key]: "x".repeat(max + 1),
        confirm: true,
      }),
    );
  }
});
test("invalid confirmations, identities, controls, duplicates and address requirements never write", async () => {
  for (const [operation, extra] of [
    ["profile", { confirm: "no" }],
    ["profile", { id: "cus_bad/path" }],
    ["profile", { operation: "email" }],
    ["profile", { revision: "stale" }],
    ["profile", { first_name: "bad\u202e" }],
    ["address_create", { first_name: " " }],
    ["address_create", { address_1: "" }],
    ["address_create", { city: "" }],
    ["address_create", { country_code: "Turkey" }],
    ["address_delete", { confirm_address_id: "cuaddr_wrong" }],
    ["address_update", { address_id: "cuaddr_bad/path" }],
  ]) {
    const t = fixture();
    const r = await t.save(initial, form(operation, extra));
    assert.equal(r.notice, "invalid");
    assert.deepEqual(t.calls, [{ kind: "auth" }]);
  }
  const t = fixture(),
    f = form();
  f.append("confirm", "yes");
  assert.equal((await t.save(initial, f)).notice, "invalid");
  assert.deepEqual(t.calls, [{ kind: "auth" }]);
});
test("authentication precedes validation and ignores attacker previous state", async () => {
  const t = fixture("unauthorized");
  await assert.rejects(
    t.save({ ...initial, values: { password: "NEVER_ECHO" } }, new FormData()),
    /unauthorized/,
  );
  assert.deepEqual(t.calls, [{ kind: "auth" }]);
});
test("customer conflicts/invalid/known rejections/unknown outcomes retain bounded edits and never replay", async () => {
  for (const [mode, notice] of [
    [409, "conflict"],
    [422, "invalid"],
    [400, "invalid"],
    [401, "error"],
    [403, "error"],
    [404, "error"],
    [503, "unconfirmed"],
    ["uncertain", "unconfirmed"],
  ]) {
    const t = fixture(mode);
    const r = await t.save(
      { ...initial, values: { password: "NEVER_ECHO" }, attempt: 4 },
      form("address_create"),
    );
    assert.equal(r.notice, notice);
    assert.equal(r.attempt, 5);
    assert.equal(r.values.address_1, "İstiklal Caddesi");
    assert.equal(r.values.revision, "a".repeat(64));
    assert.equal(JSON.stringify(r).includes("NEVER_ECHO"), false);
    assert.deepEqual(
      t.calls.map((c) => c.kind),
      ["auth", "write"],
    );
  }
});
test("only observed successful writes revalidate and redirect; identity/account/secrets never enter body", async () => {
  for (const operation of [
    "profile",
    "address_create",
    "address_update",
    "address_delete",
  ]) {
    const t = fixture();
    await assert.rejects(
      t.save(
        initial,
        form(operation, {
          email: "NEVER_ECHO",
          password: "NEVER_ECHO",
          has_account: "true",
          metadata: "NEVER_ECHO",
        }),
      ),
      (e) =>
        e instanceof Redirect &&
        e.message === "/tr/customers/cus_fixture/edit?result=saved",
    );
    assert.deepEqual(
      t.calls.map((c) => c.kind),
      ["auth", "write", "revalidate"],
    );
    const write = t.calls.find((c) => c.kind === "write");
    assert.equal(write.path, "/merchant-customers/cus_fixture/edit");
    assert.equal(write.body.confirm, true);
    for (const key of [
      "id",
      "email",
      "password",
      "has_account",
      "metadata",
      "is_default_shipping",
      "is_default_billing",
    ])
      assert.equal(key in write.body, false, key);
    if (operation === "address_create")
      assert.equal("address_id" in write.body, false);
  }
});
