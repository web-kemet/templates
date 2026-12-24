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
const validation = load("merchant-validation");
const stateModule = load("product-form-state", {
  "./merchant-validation": validation,
});
const initial = { attempt: 0, status: "idle", values: {}, fields: [] };
function form(extra = {}) {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    locale: "tr",
    currency: "usd",
    title_ar: "صابون",
    title_en: "Soap",
    handle: "test-soap",
    description_ar: "وصف",
    description_en: "Unsaved description",
    sku: "SOAP_1",
    price: "19.95",
    ...extra,
  }))
    f.set(k, v);
  return f;
}
class Redirect extends Error {}
class AdminError extends Error {
  constructor(status) {
    super("synthetic");
    this.status = status;
  }
}
function fixture(mode = "ok") {
  const calls = [];
  const previous = {
    id: "prod_fixture",
    metadata: { title_tr: "Türkçe kaynak", custom: "preserve" },
  };
  const actions = load("merchant-actions", {
    "@bubbles/locale/merchant": {
      merchantLocale: (v) => (["en", "ar", "tr"].includes(v) ? v : "en"),
    },
    "./merchant-cookie": {},
    "next/headers": {},
    "next/navigation": {
      redirect: (path) => {
        throw new Redirect(path);
      },
    },
    "next/cache": {
      revalidatePath: (path) => calls.push({ kind: "revalidate", path }),
    },
    "./merchant-validation": validation,
    "./product-form-state": stateModule,
    "./medusa-admin": {
      AdminError,
      requireMerchant: async () => {
        calls.push({ kind: "auth" });
        if (mode === "unauthorized") throw Error("unauthorized");
      },
      defaultCurrency: async () => "usd",
      getProduct: async (id) => {
        assert.equal(id, "prod_fixture");
        return previous;
      },
      admin: async (path, body) => {
        calls.push({ kind: body ? "write" : "read", path, body });
        if (path === "/stores")
          return { stores: [{ default_sales_channel_id: "sc_fixture" }] };
        if (path.startsWith("/shipping-profiles"))
          return { shipping_profiles: [{ id: "sp_fixture", type: "default" }] };
        if (body) {
          if (mode === "rejected") throw new AdminError(409);
          if (mode === "uncertain") throw Error("lost response");
          return { product: { id: "prod_created" } };
        }
        throw Error("unexpected read");
      },
    },
  });
  return { actions, calls };
}
test("bounded input state identifies fields, excludes arbitrary fields/files and preserves typed values", () => {
  const f = form({
    title_en: " ",
    handle: "Bad handle",
    price: "1.999",
    password: "never-echo",
  });
  f.append("title_ar", "duplicate");
  f.set("description_en", "x".repeat(6000));
  f.set("image", new File(["image"], "photo.webp", { type: "image/webp" }));
  const state = stateModule.productFormState(f, true, "usd");
  assert.equal(state.status, "validation");
  for (const key of [
    "title_ar",
    "title_en",
    "handle",
    "price",
    "description_en",
  ])
    assert.ok(state.fields.includes(key), key);
  assert.equal(state.values.description_en.length, 5000);
  assert.equal(state.imageSelected, true);
  assert.equal(JSON.stringify(state).includes("never-echo"), false);
  assert.equal("image" in state.values, false);
});
test("currency precision and edit fields use the existing validators", () => {
  assert.equal(
    stateModule.productFormState(form({ price: "10.5" }), true, "jpy").status,
    "validation",
  );
  assert.equal(
    stateModule.productFormState(form({ price: "10" }), true, "jpy").status,
    "idle",
  );
  assert.equal(
    stateModule.productFormState(
      form({ price: "bad", sku: "bad sku" }),
      false,
      "usd",
    ).status,
    "idle",
  );
});
test("invalid product fields cannot call native writes; action does not trust previous values", async () => {
  const f = fixture();
  const result = await f.actions.createProduct(
    { ...initial, values: { title_en: "forged" } },
    form({ title_en: "" }),
  );
  assert.equal(result.status, "validation");
  assert.equal(result.values.title_en, "");
  assert.deepEqual(
    f.calls.map((c) => c.kind),
    ["auth"],
  );
});
test("create remains draft/tracked/no-backorder and redirects only after observed success", async () => {
  const f = fixture();
  await assert.rejects(
    f.actions.createProduct(initial, form()),
    (e) =>
      e instanceof Redirect &&
      e.message === "/tr/products/prod_created?saved=created",
  );
  const writes = f.calls.filter((c) => c.kind === "write");
  assert.equal(writes.length, 1);
  assert.equal(writes[0].body.status, "draft");
  assert.equal(writes[0].body.variants[0].manage_inventory, true);
  assert.equal(writes[0].body.variants[0].allow_backorder, false);
  assert.equal(writes[0].body.variants[0].prices[0].amount, 19.95);
});
test("known rejection preserves input; uncertain save warns instead of retrying automatically", async () => {
  for (const [mode, status] of [
    ["rejected", "rejected"],
    ["uncertain", "unconfirmed"],
  ]) {
    const f = fixture(mode);
    const result = await f.actions.createProduct(initial, form());
    assert.equal(result.status, status);
    assert.equal(result.values.description_en, "Unsaved description");
    assert.equal(f.calls.filter((c) => c.kind === "write").length, 1);
    assert.equal(f.calls.filter((c) => c.kind === "revalidate").length, 0);
  }
});
test("edit keeps Turkish/custom metadata and never sends stock, prices or status", async () => {
  const f = fixture();
  await assert.rejects(
    f.actions.updateProduct(initial, form({ product: "prod_fixture" })),
    Redirect,
  );
  const write = f.calls.find((c) => c.kind === "write");
  assert.equal(write.body.metadata.title_tr, "Türkçe kaynak");
  assert.equal(write.body.metadata.custom, "preserve");
  for (const key of ["status", "variants", "stock", "prices"])
    assert.equal(write.body[key], undefined);
});
test("authentication refusal happens before validation/reads/writes", async () => {
  const f = fixture("unauthorized");
  await assert.rejects(
    f.actions.createProduct(initial, form()),
    /unauthorized/,
  );
  assert.deepEqual(
    f.calls.map((c) => c.kind),
    ["auth"],
  );
});

test("oversized or duplicate image selections fail before uploading and never enter echoed values", async () => {
  const f = fixture();
  const oversized = form();
  oversized.set(
    "image",
    new File([new Uint8Array(5 * 1024 * 1024 + 1)], "large.webp"),
  );
  const result = await f.actions.createProduct(initial, oversized);
  assert.equal(result.status, "validation");
  assert.ok(result.fields.includes("image"));
  assert.equal(result.imageSelected, true);
  assert.equal("image" in result.values, false);
  assert.deepEqual(
    f.calls.map((c) => c.kind),
    ["auth"],
  );
  const duplicate = form();
  duplicate.append("image", new File(["first"], "one.png"));
  duplicate.append("image", new File(["second"], "two.png"));
  assert.ok(
    stateModule
      .productFormState(duplicate, true, "usd")
      .fields.includes("image"),
  );
});
