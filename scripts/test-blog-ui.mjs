// Read-only browser presentation checks. Does not create/edit/publish posts or test API behavior.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const browser = await launchBrowser();
try {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:3001/en/login");
  const credentials = JSON.parse(readFileSync(".local/accounts.json")).admin;
  await page.locator("[name=email]").fill(credentials.email);
  await page.locator("[name=password]").fill(credentials.password);
  await page.locator("form button").click();
  await page.waitForURL("http://127.0.0.1:3001/en");
  for (const locale of ["en", "ar"])
    for (const origin of ["http://127.0.0.1:3001", "http://127.0.0.1:3000"]) {
      await page.goto(`${origin}/${locale}/blog`);
      await expect(page.locator("h1")).toBeVisible();
      await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
      for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await expect
          .poll(() =>
            page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          )
          .toBe(true);
      }
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      assert.deepEqual(
        result.violations.map((v) => v.id),
        [],
      );
      await page.screenshot({
        path: `.local/blog-${origin.endsWith("3001") ? "dashboard" : "storefront"}-${locale}.png`,
        fullPage: true,
      });
    }
  assert.deepEqual(errors, []);
  console.log(
    "Blog read-only listings: English/Arabic, 320–1440px, axe and browser errors passed. Editor, publish flows and all server-side tests deferred.",
  );
} finally {
  await browser.close();
}
