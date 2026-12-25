import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import {
  locales,
  isLocale,
  resolveLocale,
  merchantLocale,
  direction,
} from "../packages/locale/src/merchant.ts";
import * as storefront from "../packages/locale/src/index.ts";
import {
  merchantMessages,
  message,
} from "../packages/locale/src/merchant-messages.ts";
const require = createRequire(import.meta.url),
  ts = require("../apps/dashboard/node_modules/typescript");
test("merchant language negotiation is independent of storefront and respects saved preference", () => {
  assert.deepEqual(locales, ["ar", "en", "tr"]);
  assert.ok(isLocale("tr"));
  assert.equal(direction("tr"), "ltr");
  assert.equal(direction("ar"), "rtl");
  for (const header of ["tr-TR,tr;q=0.9,en;q=0.8", "de;q=0.5,tr-TR;q=0.9"])
    assert.equal(resolveLocale(undefined, header), "tr");
  assert.equal(resolveLocale("en", "tr-TR"), "en");
  assert.equal(resolveLocale("ar", "tr-TR"), "ar");
  assert.equal(resolveLocale("tr", "en-US"), "tr");
  assert.equal(resolveLocale(undefined, "tr;q=0,en;q=0.5"), "en");
  assert.equal(resolveLocale("invalid", "tr;q=bogus,ar;q=0.9"), "ar");
  assert.equal(merchantLocale("../../tr"), "en");
  assert.equal(merchantLocale(["tr"]), "en");
  assert.equal(merchantLocale("tr"), "tr");
  assert.deepEqual(storefront.locales, ["ar", "en"]);
  assert.equal(storefront.isLocale("tr"), false);
  assert.equal(storefront.resolveLocale("tr", "tr-TR,en;q=0.5"), "en");
});
test("every merchant message has complete EN/AR/TR translations and identical interpolation names", () => {
  assert.ok(Object.keys(merchantMessages).length > 900);
  const sameAllowed = new Set(["SKU", "IPN status", "ZATCA & VAT"]);
  for (const [key, entry] of Object.entries(merchantMessages)) {
    assert.deepEqual(Object.keys(entry).sort(), ["ar", "en", "tr"]);
    for (const locale of locales) {
      assert.ok(entry[locale].trim(), `${key} ${locale} empty`);
      const names = (s) =>
        [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
      assert.deepEqual(
        names(entry.en),
        names(entry[locale]),
        `${key} ${locale} placeholders`,
      );
      const values = Object.fromEntries(
        names(entry.en).map((n) => [n, "ÇİLEK ıİşğçöü"]),
      );
      assert.equal(message(locale, key, values).includes("undefined"), false);
    }
    if (entry.en === entry.tr)
      assert.ok(sameAllowed.has(entry.en), `${key} untranslated ${entry.en}`);
  }
  assert.throws(() => message("xx", "m0001"));
  assert.throws(() => message("tr", "dynamic1"));
  assert.equal(message("tr", "dynamic1", { v0: 2 }), "Ürün görseli 2");
  assert.equal(new Intl.NumberFormat("tr-TR").format(1234.5), "1.234,5");
});
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? files(join(dir, e.name))
      : /\.tsx?$/.test(e.name)
        ? [join(dir, e.name)]
        : [],
  );
}
function binaryUiWithoutTurkish(n, src) {
  return (
    ts.isConditionalExpression(n) &&
    /^(ar|arabic|locale\s*===\s*"ar")$/.test(n.condition.getText(src)) &&
    ts.isStringLiteral(n.whenFalse) &&
    ts.isStringLiteral(n.whenTrue) &&
    !(
      ts.isConditionalExpression(n.parent) &&
      n.parent.whenFalse === n &&
      /^locale\s*===\s*"tr"$/.test(n.parent.condition.getText(src))
    )
  );
}
test("localization guard distinguishes a complete Turkish branch from a genuinely binary UI", () => {
  for (const [text, expected] of [
    ['locale === "tr" ? "Türkçe" : locale === "ar" ? "عربي" : "English"', 0],
    ['locale === "ar" ? "عربي" : "English"', 1],
    ['ar ? "عربي" : "English"', 1],
  ]) {
    const src = ts.createSourceFile("sample.tsx", text, 99, true, 4);
    let found = 0;
    function visit(n) {
      if (binaryUiWithoutTurkish(n, src)) found++;
      ts.forEachChild(n, visit);
    }
    visit(src);
    assert.equal(found, expected, text);
  }
});
test("dashboard routes and form actions use merchant locale capabilities, never a binary form-locale redirect", () => {
  const paths = [
    ...files("apps/dashboard/app"),
    ...files("apps/dashboard/lib"),
    ...files("apps/dashboard/components"),
  ];
  for (const path of paths) {
    const text = readFileSync(path, "utf8");
    assert.ok(!text.includes('from "@bubbles/locale"'), path);
    assert.ok(
      !/get\("locale"\)\s*===\s*"ar"\s*\?\s*"ar"\s*:\s*"en"/.test(text),
      path,
    );
    const src = ts.createSourceFile(
      path,
      text,
      99,
      true,
      path.endsWith("tsx") ? 4 : 3,
    );
    function visit(n) {
      if (
        ts.isCallExpression(n) &&
        n.expression.getText(src) === "message" &&
        n.arguments[1] &&
        ts.isStringLiteral(n.arguments[1])
      )
        assert.ok(
          n.arguments[1].text in merchantMessages,
          `${path} missing key`,
        );
      if (binaryUiWithoutTurkish(n, src))
        assert.ok(
          ["ar", "en", "name_en"].includes(n.whenFalse.text),
          `${path}: binary UI translation ${n.getText(src)}`,
        );
      ts.forEachChild(n, visit);
    }
    visit(src);
  }
  const proxy = readFileSync("packages/locale/src/merchant-proxy.ts", "utf8");
  assert.ok(proxy.includes("bubbles-merchant-locale"));
  assert.ok(!proxy.includes('"bubbles-locale"'));
  assert.ok(proxy.includes("url.searchParams.delete(key)"));
  assert.ok(proxy.includes('url.hash = ""'));
});
