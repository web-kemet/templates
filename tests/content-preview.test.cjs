const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve("apps/backend/package.json"));
const { contentDefaults } = req(
  "./.medusa/server/src/lib/storefront-content.js",
);
const { POST } = req(
  "./.medusa/server/src/api/admin/storefront-content/preview/route.js",
);

function response() {
  return {
    headers: {},
    body: null,
    setHeader(key, value) {
      this.headers[key] = value;
    },
    json(body) {
      this.body = body;
    },
  };
}
const scope = new Proxy(
  {},
  {
    get() {
      throw Error("Preview must not access persistence");
    },
  },
);
test("preview normalizes full unsaved content without accessing persistence", async () => {
  const res = response();
  await POST(
    {
      scope,
      body: {
        ...contentDefaults,
        home_title_en: "  Private unsaved title  ",
        privacy_en: "Plain <script>not executable</script> صابون Çilek",
        _operation: "publish",
      },
    },
    res,
  );
  assert.equal(res.headers["Cache-Control"], "private, no-store");
  assert.equal(res.body.content.home_title_en, "Private unsaved title");
  assert.equal(
    res.body.content.privacy_en,
    "Plain <script>not executable</script> صابون Çilek",
  );
  assert.deepEqual(Object.keys(res.body.content), Object.keys(contentDefaults));
  assert.equal(Object.hasOwn(res.body.content, "_operation"), false);
});
test("preview rejects invalid image URLs, missing fields and invalid choices", async () => {
  for (const changed of [
    { why_image: "javascript:alert(1)" },
    { why_image: "//untrusted.invalid/image.webp" },
    { home_title_en: "" },
    { navigation: "shop,shop" },
    { slide_count: "99" },
  ]) {
    const res = response();
    await assert.rejects(
      POST({ scope, body: { ...contentDefaults, ...changed } }, res),
    );
    assert.equal(res.body, null);
  }
});
