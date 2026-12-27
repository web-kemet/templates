import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const req = createRequire(
  new URL("../apps/dashboard/package.json", import.meta.url),
);
const backend = createRequire(
  new URL("../apps/backend/package.json", import.meta.url),
);
const ts = req("typescript");
const React = req("react");
const { renderToStaticMarkup } = req("react-dom/server");
function load(path, deps = {}) {
  const module = { exports: {} };
  const source = ts.transpileModule(
    readFileSync(new URL("../" + path, import.meta.url), "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
    },
  ).outputText;
  new Function("require", "module", "exports", source)(
    (id) => {
      if (id in deps) return deps[id];
      if (["react", "react/jsx-runtime"].includes(id)) return req(id);
      throw Error("Unexpected dependency " + id);
    },
    module,
    module.exports,
  );
  return module.exports;
}
const palettes = load("apps/dashboard/lib/brand-palettes.ts");
const { brandDefaults, validateBrand } = backend(
  "./.medusa/server/src/lib/brand-settings.js",
);
const { message } = load("packages/locale/src/merchant-messages.ts");
const { MerchantBrand } = load("apps/dashboard/components/merchant-brand.tsx", {
  "@bubbles/locale/merchant-messages": { message },
  "../lib/brand-actions": { saveBrand: async (state) => state },
  "../lib/brand-palettes": palettes,
});
test("each color preset passes actual server validation and preserves identity/assets/settings", () => {
  const initial = {
    ...brandDefaults,
    name_en: "Client store",
    logo: "/client/logo.png",
    email: "client@example.test",
    _revision: "do-not-change",
    sentinel: "keep",
  };
  for (const preset of palettes.brandPalettes) {
    const applied = palettes.applyBrandPalette(initial, preset.id);
    assert.notEqual(applied, initial);
    assert.equal(applied.name_en, initial.name_en);
    assert.equal(applied.logo, initial.logo);
    assert.equal(applied.email, initial.email);
    assert.equal(applied._revision, initial._revision);
    assert.equal(applied.sentinel, "keep");
    assert.equal(palettes.selectedBrandPalette(applied), preset.id);
    assert.equal(validateBrand(applied).mint, preset.colors.mint);
    for (const locale of ["en", "ar", "tr"]) assert.ok(preset.name[locale]);
  }
  assert.equal(initial.mint, brandDefaults.mint);
  assert.throws(() => palettes.applyBrandPalette(initial, "unknown"));
  const lower = Object.fromEntries(
    Object.entries(palettes.brandPalettes[0].colors).map(([k, v]) => [
      k,
      v.toLowerCase(),
    ]),
  );
  assert.equal(palettes.selectedBrandPalette(lower), "sea");
  lower.mint = "#123456";
  assert.equal(palettes.selectedBrandPalette(lower), "custom");
});
test("actual branding component renders accessible palette selection and controlled color values in every dashboard language", () => {
  for (const locale of ["en", "ar", "tr"]) {
    const html = renderToStaticMarkup(
      React.createElement(MerchantBrand, {
        initial: { ...brandDefaults, _revision: "original-revision" },
        locale,
      }),
    );
    for (const preset of palettes.brandPalettes)
      assert.ok(html.includes(preset.name[locale]));
    assert.equal((html.match(/aria-pressed="true"/g) || []).length, 1);
    assert.ok(html.includes('value="#0F7D73"'));
    assert.ok(html.includes('value="original-revision"'));
    assert.ok(html.includes('type="color"'));
    assert.ok(html.includes('aria-live="polite"'));
    assert.ok(html.includes('type="button"'));
  }
});
