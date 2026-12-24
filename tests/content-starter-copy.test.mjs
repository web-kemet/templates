import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import {
  starterCopyUpdates,
  starterCopySuggestions,
  starterCopyReplacement,
} from "../packages/locale/src/content-starter-copy.ts";
const req = createRequire(resolve("apps/backend/package.json"));
const { contentDefaults, contentRecord } = req(
  "./.medusa/server/src/lib/storefront-content.js",
);

test("every suggested replacement matches the production starter defaults", () => {
  assert.equal(starterCopyUpdates.length, 16);
  assert.equal(new Set(starterCopyUpdates.map((u) => u.field)).size, 16);
  for (const update of starterCopyUpdates) {
    assert.equal(
      contentDefaults[update.field],
      update.replacement,
      update.field,
    );
    assert.notEqual(update.previous, update.replacement);
    assert.ok(update.label.every(Boolean));
  }
  assert.deepEqual(starterCopySuggestions(contentDefaults), []);
});
test("suggestions require exact known text in the corresponding field", () => {
  const values = Object.fromEntries(
    starterCopyUpdates.map((u) => [u.field, u.previous]),
  );
  const before = structuredClone(values);
  assert.equal(starterCopySuggestions(values).length, 16);
  assert.deepEqual(values, before);
  for (const update of starterCopyUpdates) {
    assert.equal(
      starterCopyReplacement(update.field, update.previous),
      update.replacement,
    );
    assert.equal(
      starterCopyReplacement(update.field, update.previous + " "),
      undefined,
    );
    assert.equal(
      starterCopyReplacement(update.field, "Merchant-written story"),
      undefined,
    );
    assert.equal(
      starterCopyReplacement("privacy_en", update.previous),
      undefined,
    );
  }
  assert.equal(
    starterCopyReplacement("not_a_content_field", "Development template"),
    undefined,
  );
  assert.equal(
    starterCopyReplacement("footer_note_en", "Development template"),
    "",
  );
});
test("merchant edits and policy text are not suggestions", () => {
  const values = {
    ...contentDefaults,
    about_body_en: "We are preparing our seasonal collection.",
    privacy_en: "Development template",
    terms_ar: "قالب تطويري",
  };
  assert.deepEqual(starterCopySuggestions(values), []);
});
test("reading saved draft/public content preserves old wording and custom merchant edits", async () => {
  const legacy = Object.fromEntries(
    starterCopyUpdates.map((u) => [u.field, u.previous]),
  );
  const store = {
    id: "store_fixture",
    metadata: {
      platform_content: {
        schema_version: 1,
        draft: {
          ...contentDefaults,
          ...legacy,
          about_body_en: "Our own merchant story",
        },
        published: {
          ...contentDefaults,
          ...legacy,
          footer_note_ar: "ملاحظة التاجر الخاصة",
        },
      },
    },
  };
  const before = structuredClone(store);
  const result = await contentRecord({
    resolve() {
      return {
        async listStores() {
          return [store];
        },
      };
    },
  });
  assert.equal(result.draft.about_body_en, "Our own merchant story");
  assert.equal(result.draft.footer_note_en, "Development template");
  assert.equal(result.published.footer_note_ar, "ملاحظة التاجر الخاصة");
  assert.equal(result.published.about_body_en, legacy.about_body_en);
  assert.deepEqual(store, before);
  assert.equal(starterCopySuggestions(result.draft).length, 15);
});
