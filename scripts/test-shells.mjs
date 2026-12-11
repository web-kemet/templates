import assert from "node:assert/strict";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
// Anonymous dashboard smoke. Authenticated product operations live in test-merchant.mjs.
const browser = await launchBrowser();
try {
  for (const locale of ["en", "ar"]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:3001/${locale}/products/new`, {
      waitUntil: "networkidle",
    });
    assert.equal(new URL(page.url()).pathname, `/${locale}/login`);
    assert.equal(
      await page.locator("html").getAttribute("dir"),
      locale === "ar" ? "rtl" : "ltr",
    );
    for (const width of [320, 390, 768, 820, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      axe.violations.map((v) => v.id),
      [],
    );
    await context.close();
    console.log(
      `PASS public merchant shell ${locale}: protected product route, sign-in, six widths, axe.`,
    );
  }
} finally {
  await browser.close();
}
