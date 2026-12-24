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
const content = load("content-form-state"),
  library = load("library-form-state");
class AdminError extends Error {
  constructor(status) {
    super("synthetic");
    this.status = status;
  }
}
const form = (extra) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    locale: "tr",
    _revision: "a".repeat(64),
    ...extra,
  }))
    f.set(k, v);
  return f;
};
function fixture(mode = "ok") {
  const calls = [];
  const deps = {
    "@bubbles/locale/merchant": {
      merchantLocale: (v) => (v === "tr" ? "tr" : "en"),
    },
    "next/cache": {
      revalidatePath: (path) => calls.push({ revalidate: path }),
    },
    "./medusa-admin": {
      AdminError,
      requireMerchant: async () => {
        calls.push({ auth: true });
        if (mode === "auth") throw Error("auth");
      },
      admin: async (path, body) => {
        calls.push({ path, body });
        if (typeof mode === "number") throw new AdminError(mode);
        return {
          revision: "b".repeat(64),
          draft: { home_title_en: "Normalized native text" },
        };
      },
    },
    "./content-form-state": content,
    "./library-form-state": library,
  };
  return {
    content: load("content-actions", deps),
    library: load("library-actions", deps),
    calls,
  };
}
test("content schema whitelist exactly matches native content fields", () => {
  const native = require("./.medusa/server/src/lib/storefront-content.js");
  assert.deepEqual(
    [...content.contentFields].sort(),
    Object.keys(native.contentDefaults).sort(),
  );
});
test("content bounded retention omits arbitrary/password/file fields and blocks oversized or duplicate text", async () => {
  const f = form({
    _operation: "save",
    home_title_en: "Kept",
    privacy_en: "x".repeat(20001),
    password: "never echo",
    arbitrary: "ignored",
  });
  f.append("home_title_en", "duplicate");
  const fx = fixture();
  const state = await fx.content.saveContent({ values: {} }, f);
  assert.equal(state.notice, "invalid");
  assert.equal(state.values.privacy_en.length, 20000);
  assert.equal(state.values.password, undefined);
  assert.deepEqual(fx.calls, [{ auth: true }]);
});
test("content authentication precedes work, conflicts/uncertainty retain revisions, confirmed writes use native response", async () => {
  const f = form({ _operation: "publish", home_title_en: "Unsaved" });
  const denied = fixture("auth");
  await assert.rejects(
    () => denied.content.saveContent({ values: {} }, f),
    /auth/,
  );
  for (const [status, notice] of [
    [409, "conflict"],
    [503, "unconfirmed"],
    [400, "invalid"],
  ]) {
    const fx = fixture(status);
    const state = await fx.content.saveContent({ values: {} }, f);
    assert.equal(state.notice, notice);
    assert.equal(state.values._revision, "a".repeat(64));
    assert.equal(state.values.home_title_en, "Unsaved");
    assert.equal(fx.calls.filter((c) => c.body).length, 1);
  }
  const fx = fixture();
  const state = await fx.content.saveContent({ values: {} }, f);
  assert.equal(state.notice, "published");
  assert.equal(state.values.home_title_en, "Normalized native text");
  assert.equal(state.values._revision, "b".repeat(64));
});
test("media invalid/duplicate/oversize files are refused without upload and never returned in state", async () => {
  for (const image of [
    null,
    new File([""], "empty.png"),
    new File([Buffer.alloc(5 * 1024 * 1024 + 1)], "large.png"),
  ]) {
    const f = form({
      operation: "upload",
      alt_en: "Kept English",
      alt_ar: "وصف",
    });
    if (image) f.set("image", image);
    const fx = fixture();
    const state = await fx.library.saveLibrary({ values: {} }, f);
    assert.equal(state.notice, "invalid");
    assert.equal(state.values.alt_en, "Kept English");
    assert.equal(state.values.image, undefined);
    assert.deepEqual(fx.calls, [{ auth: true }]);
  }
  const f = form({ operation: "upload", alt_en: "English", alt_ar: "وصف" });
  f.append("image", new File(["x"], "a.png"));
  f.append("image", new File(["x"], "b.png"));
  assert.equal(library.libraryFormValues(f).invalid, true);
});
test("media upload uses base64 only in native request, preserves descriptions/revision on uncertain saves", async () => {
  const f = form({
    operation: "upload",
    alt_en: "Description",
    alt_ar: "وصف",
    password: "never echo",
  });
  f.set(
    "image",
    new File(["synthetic image bytes"], "image.png", { type: "image/png" }),
  );
  const fx = fixture(503);
  const state = await fx.library.saveLibrary({ values: {} }, f);
  assert.equal(state.notice, "unconfirmed");
  assert.equal(state.values._revision, "a".repeat(64));
  assert.equal(state.values.alt_en, "Description");
  assert.ok(
    !JSON.stringify(state).includes(
      Buffer.from("synthetic image bytes").toString("base64"),
    ),
  );
  assert.equal(
    fx.calls[1].body.content,
    Buffer.from("synthetic image bytes").toString("base64"),
  );
  assert.equal(fx.calls[1].body.password, undefined);
});
test("media update excludes uploads, preserves stale baseline and advances revision only on confirmed response", async () => {
  for (const [mode, notice] of [
    [409, "conflict"],
    ["ok", "saved"],
  ]) {
    const fx = fixture(mode);
    const f = form({
      operation: "update",
      id: "file_owned",
      alt_en: "Updated",
      alt_ar: "وصف",
      content: "must not forward",
    });
    const state = await fx.library.saveLibrary({ values: {} }, f);
    assert.equal(state.notice, notice);
    assert.equal(fx.calls[1].body.content, undefined);
    assert.equal(
      state.values._revision,
      mode === 409 ? "a".repeat(64) : "b".repeat(64),
    );
  }
});
function nativeScope() {
  const store = {
    id: "store_fixture",
    metadata: { custom: "preserve" },
    default_sales_channel_id: "sc_fixture",
  };
  const files = [],
    deleted = [];
  let updates = 0,
    fail = false;
  return {
    store,
    files,
    deleted,
    get updates() {
      return updates;
    },
    set fail(value) {
      fail = value;
    },
    resolve(key) {
      if (key === "store")
        return {
          async listStores() {
            return [store];
          },
          async updateStores(id, body) {
            assert.equal(id, store.id);
            if (fail) throw Error("synthetic failed persistence");
            updates++;
            store.metadata = body.metadata;
          },
        };
      if (key === "locking")
        return {
          async execute(name, callback) {
            assert.equal(name, "platform-store-settings");
            return callback();
          },
        };
      if (key === "file")
        return {
          async createFiles(items) {
            files.push(...items);
            return [
              {
                id: "file_" + files.length,
                url: "https://media.example.invalid/image.webp",
              },
            ];
          },
          async deleteFiles(ids) {
            deleted.push(...ids);
          },
        };
      throw Error("Unexpected native service " + key);
    },
  };
}
test("actual native content route preserves draft/publication split, metadata and stale-revision refusal", async () => {
  const native = require("./.medusa/server/src/lib/storefront-content.js");
  const route = require("./.medusa/server/src/api/admin/storefront-content/route.js");
  const scope = nativeScope();
  const initial = await native.contentRecord(scope);
  let response;
  const draft = {
    ...initial.draft,
    home_title_en: "Unsaved storefront heading",
  };
  await route.POST(
    {
      scope,
      body: { ...draft, _operation: "save", _revision: initial.revision },
    },
    {
      json(value) {
        response = value;
      },
    },
  );
  assert.equal(response.draft.home_title_en, "Unsaved storefront heading");
  assert.equal(
    response.published.home_title_en,
    initial.published.home_title_en,
  );
  assert.equal(scope.store.metadata.custom, "preserve");
  await assert.rejects(
    () =>
      route.POST(
        {
          scope,
          body: {
            ...draft,
            _operation: "publish",
            _revision: initial.revision,
          },
        },
        { json() {} },
      ),
    /Content changed/,
  );
  assert.equal(scope.updates, 1);
  await route.POST(
    {
      scope,
      body: { ...draft, _operation: "publish", _revision: response.revision },
    },
    {
      json(value) {
        response = value;
      },
    },
  );
  assert.equal(response.published.home_title_en, draft.home_title_en);
  assert.equal(scope.updates, 2);
});
test("actual native media route optimizes uploads, guards revision/asset identity and compensates failed persistence", async () => {
  const native = require("./.medusa/server/src/lib/media-library.js");
  const route = require("./.medusa/server/src/api/admin/media-library/route.js");
  const sharp = require("sharp");
  const input = await sharp({
    create: { width: 40, height: 30, channels: 3, background: "red" },
  })
    .jpeg()
    .withMetadata()
    .toBuffer();
  const scope = nativeScope();
  let response;
  const initial = await native.mediaLibrary(scope);
  const upload = {
    operation: "upload",
    _revision: initial.revision,
    alt_en: "Library image",
    alt_ar: "صورة المكتبة",
    content: input.toString("base64"),
  };
  await route.POST(
    { scope, body: upload },
    {
      json(value) {
        response = value;
      },
    },
  );
  assert.equal(response.assets.length, 1);
  const saved = Buffer.from(scope.files[0].content, "base64");
  const info = await sharp(saved).metadata();
  assert.equal(info.format, "webp");
  assert.equal(info.exif, undefined);
  assert.equal(info.width, 40);
  assert.equal(scope.store.metadata.custom, "preserve");
  const update = {
    operation: "update",
    id: response.assets[0].id,
    _revision: initial.revision,
    alt_en: "Changed",
    alt_ar: "تحديث",
  };
  await assert.rejects(
    () => route.POST({ scope, body: update }, { json() {} }),
    /Media changed/,
  );
  update._revision = response.revision;
  await assert.rejects(
    () =>
      route.POST(
        { scope, body: { ...update, id: "file_not_owned" } },
        { json() {} },
      ),
    /Unknown media/,
  );
  await route.POST(
    { scope, body: update },
    {
      json(value) {
        response = value;
      },
    },
  );
  assert.equal(response.assets[0].alt_en, "Changed");
  assert.equal(scope.files.length, 1);
  scope.fail = true;
  await assert.rejects(
    () =>
      route.POST(
        { scope, body: { ...upload, _revision: response.revision } },
        { json() {} },
      ),
    /synthetic failed persistence/,
  );
  assert.deepEqual(scope.deleted, ["file_2"]);
});
