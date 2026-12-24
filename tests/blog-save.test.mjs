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
const valuesModule = load("blog-form-state");
class AdminError extends Error {
  constructor(status) {
    super("synthetic");
    this.status = status;
  }
}
const initial = {
  values: { slug: "article", title_en: "Saved", body_en: "Saved body" },
  savedValues: { slug: "article", title_en: "Saved", body_en: "Saved body" },
  revision: "a".repeat(64),
  publishedSlug: "article",
};
function form(extra = {}) {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    locale: "tr",
    id: "post_fixture",
    operation: "save",
    slug: "article",
    title_en: "New title",
    title_ar: "مقال",
    body_en: "New body",
    body_ar: "نص",
    ...extra,
  }))
    f.set(k, v);
  return f;
}
function fixture(mode = "success") {
  const calls = [];
  const actions = load("blog-actions", {
    "./blog-form-state": valuesModule,
    "@bubbles/locale/merchant": {
      merchantLocale: (v) => (v === "tr" ? "tr" : "en"),
    },
    "next/navigation": {
      redirect: () => {
        throw Error("redirect");
      },
    },
    "next/cache": {
      revalidatePath: (path) => calls.push({ revalidate: path }),
    },
    "./medusa-admin": {
      AdminError,
      requireMerchant: async () => {
        calls.push({ auth: true });
        if (mode === "auth") throw Error("sign in");
      },
      admin: async (path, body) => {
        calls.push({ path, body });
        if (typeof mode === "number") throw new AdminError(mode);
        return {
          post: {
            draft: body.draft || initial.savedValues,
            revision: "b".repeat(64),
            published:
              body.operation === "unpublish"
                ? null
                : body.operation === "publish"
                  ? body.draft
                  : null,
          },
        };
      },
    },
  });
  return { actions, calls };
}
test("Blog action bounds and whitelists retained fields before any native write", async () => {
  const f = form({
    body_en: "x".repeat(40001),
    password: "must not echo",
    arbitrary: "ignored",
  });
  f.append("title_ar", "duplicate");
  const { actions, calls } = fixture();
  const state = await actions.saveBlog(initial, f);
  assert.equal(state.notice, "invalid");
  assert.equal(state.values.body_en.length, 40000);
  assert.ok(state.fields.includes("body_en"));
  assert.ok(state.fields.includes("title_ar"));
  assert.ok(!JSON.stringify(state).includes("must not echo"));
  assert.deepEqual(calls, [{ auth: true }]);
});
test("Blog publish preflight links missing translations/body/cover-alt without writing", async () => {
  const { actions, calls } = fixture();
  const state = await actions.saveBlog(
    initial,
    form({
      operation: "publish",
      title_ar: "",
      body_ar: "",
      cover: "/media/cover.webp",
    }),
  );
  assert.equal(state.notice, "invalid");
  for (const key of ["title_ar", "body_ar", "alt_en", "alt_ar"])
    assert.ok(state.fields.includes(key));
  assert.equal(calls.length, 1);
});
test("Blog authentication first, conflicts and uncertainty preserve old revision and saved baseline", async () => {
  const denied = fixture("auth");
  await assert.rejects(
    () => denied.actions.saveBlog(initial, form()),
    /sign in/,
  );
  assert.equal(denied.calls.length, 1);
  for (const [status, notice] of [
    [409, "conflict"],
    [400, "invalid"],
    [503, "unconfirmed"],
    [401, "error"],
  ]) {
    const { actions, calls } = fixture(status);
    const state = await actions.saveBlog(initial, form());
    assert.equal(state.notice, notice);
    assert.equal(state.revision, initial.revision);
    assert.deepEqual(state.savedValues, initial.savedValues);
    assert.equal(state.values.body_en, "New body");
    assert.equal(calls.filter((c) => c.body).length, 1);
    assert.equal(calls[1].body._revision, initial.revision);
  }
});
test("Blog save/publish update confirmed baseline, unpublish excludes edits but preserves them in the form", async () => {
  for (const operation of ["save", "publish", "unpublish"]) {
    const { actions, calls } = fixture();
    const state = await actions.saveBlog(
      initial,
      form({ operation, confirm: "on" }),
    );
    assert.equal(
      state.notice,
      operation === "save"
        ? "saved"
        : operation === "publish"
          ? "published"
          : "unpublished",
    );
    assert.equal(state.revision, "b".repeat(64));
    assert.equal(calls[1].body.confirm, true);
    if (operation === "unpublish") {
      assert.equal(calls[1].body.draft, undefined);
      assert.deepEqual(state.savedValues, initial.savedValues);
      assert.equal(state.values.body_en, "New body");
      assert.equal(state.publishedSlug, null);
    } else assert.equal(state.savedValues.body_en, "New body");
  }
});

test("Blog multipart CRLF is normalized before bounds, matching native validation", () => {
  const parsed = valuesModule.blogFormValues(
    form({ body_en: "x\r\n".repeat(15000) }),
  );
  assert.equal(parsed.values.body_en, "x\n".repeat(15000));
  assert.ok(!parsed.fields.includes("body_en"));
});
