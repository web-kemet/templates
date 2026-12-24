import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { merchantMessages } from "../packages/locale/src/merchant-messages.ts";

test("ordinary storefront footer links to licenses without upstream branding", () => {
  const source = readFileSync("apps/storefront/components/furni-storefront.tsx", "utf8");
  const footer = source.slice(source.indexOf('<div className="f-footer-bottom">'));
  assert.doesNotMatch(footer, /medusa|furni|untree/i);
  assert.match(footer, /href="\/licenses\.txt"/);
});
test("required design attribution remains accessible behind the neutral link", () => {
  const notices = readFileSync("apps/storefront/public/licenses.txt", "utf8");
  assert.match(notices, /Furni by Untree\.co/);
  assert.match(notices, /https:\/\/creativecommons\.org\/licenses\/by\/3\.0\//);
  assert.match(notices, /Adapted:/);
});
test("merchant interface messages contain no upstream engine/theme names", () => {
  for (const [key, translations] of Object.entries(merchantMessages))
    for (const [locale, text] of Object.entries(translations))
      assert.doesNotMatch(text, /\bmedusa\b|\bfurni\b|untree\.co/i, `${key}/${locale}`);
  assert.match(merchantMessages.m0754.en, /unavailable/);
});
