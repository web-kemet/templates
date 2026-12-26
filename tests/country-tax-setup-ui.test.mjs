// Real component/server rendering. This does not claim interactive browser acceptance.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const req = createRequire(
  new URL("../apps/dashboard/package.json", import.meta.url),
);
const ts = req("typescript"),
  React = req("react");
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
      throw Error("Unexpected dependency: " + id);
    },
    module,
    module.exports,
  );
  return module.exports;
}
const { message } = load("packages/locale/src/merchant-messages.ts");
const { MerchantMarketTaxSetup } = load(
  "apps/dashboard/components/merchant-market-tax-setup.tsx",
  {
    "@bubbles/locale/merchant": {
      countryName: (locale, code) =>
        new Intl.DisplayNames([locale], { type: "region" }).of(
          code.toUpperCase(),
        ),
    },
    "@bubbles/locale/merchant-messages": { message },
    "../lib/commerce-actions": { saveCommerce: async () => {} },
    "./merchant-submit": {
      MerchantSubmit: ({ children }) =>
        React.createElement("button", null, children),
    },
  },
);
function render(country, locale, extra = {}) {
  const fiscal = {
    tr: "tr_fiscal_review",
    sa: "sa_zatca",
    us: "us_jurisdiction_review",
  }[country];
  const data = {
    revision: "r1",
    effective: { region_id: "reg_one" },
    regions: [
      {
        id: "reg_one",
        name: "Chosen market",
        countries: [{ iso_2: country }],
        is_tax_inclusive: false,
      },
    ],
    tax_guidance: [
      {
        country_code: country,
        editable: country !== "us",
        setup_policy:
          country === "us" ? "jurisdiction_required" : "country_default_review",
        fiscal_profile: fiscal,
        rate: country === "sa" ? 15 : country === "tr" ? 20 : null,
        origin: "reference",
        name: "VAT",
        code: "REFERENCE",
        authority_url: null,
        ...extra,
      },
    ],
  };
  return renderToStaticMarkup(
    React.createElement(MerchantMarketTaxSetup, { data, locale }),
  );
}
test("actual country setup renders localized Saudi/Turkish fiscal requirements and never a national US rate form", () => {
  for (const locale of ["en", "ar", "tr"]) {
    const sa = render("sa", locale),
      tr = render("tr", locale),
      us = render("us", locale);
    assert.ok(sa.includes('data-testid="country-tax-profile"'));
    assert.ok(sa.includes('data-testid="guided-tax-form"'));
    assert.ok(sa.includes("ZATCA"));
    const warning = renderToStaticMarkup(
      React.createElement("p", null, message(locale, "taxProfileZatcaPending")),
    );
    assert.ok(sa.includes(warning));
    assert.ok(tr.includes('data-testid="guided-tax-form"'));
    assert.ok(!tr.includes(warning));
    assert.ok(!us.includes('data-testid="guided-tax-form"'));
    assert.ok(!us.includes('name="rate"'));
    assert.ok(
      us.includes(
        renderToStaticMarkup(
          React.createElement("p", null, message(locale, "taxProfileUS")),
        ),
      ),
    );
  }
});
test("saved zero stays visible and an advanced Saudi configuration stays read-only without hiding its fiscal warning", () => {
  assert.match(
    render("sa", "en", { rate: 0, origin: "saved" }),
    /name="rate"[^>]*value="0"/,
  );
  const advanced = render("sa", "en", { editable: false, origin: "advanced" });
  assert.ok(!advanced.includes('data-testid="guided-tax-form"'));
  assert.ok(advanced.includes(message("en", "taxProfileZatcaPending")));
});
