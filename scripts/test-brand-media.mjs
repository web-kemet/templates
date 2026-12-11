import assert from "node:assert/strict";
import { launchBrowser } from "./browser.mjs";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const browser = await launchBrowser();
try {
  for (const locale of ["en", "ar"]) {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const width of [320, 390, 768, 820, 1024, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(`http://127.0.0.1:3000/${locale}`, {
        waitUntil: "networkidle",
      });
      await page.locator("footer").scrollIntoViewIfNeeded();
      await page.waitForLoadState("networkidle");
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `overflow ${locale}/${width}`,
      );
      assert.equal(
        await page.locator('img[src^="/furni/"]').count(),
        0,
        "no furniture imagery",
      );
      assert.equal(
        await page
          .locator(".f-hero-art img")
          .first()
          .evaluate((i) => getComputedStyle(i).transform),
        "none",
        "never mirror packaging",
      );
      assert.ok(
        (await page.locator("link[rel=icon]").getAttribute("href")) ===
          "/bubbles/icon.png",
      );
      await page.locator("img").evaluateAll(async (images) => {
        await Promise.all(
          images.map((image) => {
            image.loading = "eager";
            return image.decode().catch(() => {});
          }),
        );
      });
      for (const img of await page.locator("img").all())
        assert.ok(
          await img.evaluate((i) => i.complete && i.naturalWidth > 0),
          `loaded ${await img.getAttribute("src")}`,
        );
      await page.evaluate(() => scrollTo(0, 0));
      if ([390, 1440].includes(width)) {
        await page.screenshot({
          path: `.local/ui-checks/brand-${locale}-${width}.png`,
          fullPage: true,
        });
        const result = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze();
        assert.deepEqual(
          result.violations.map((v) => ({
            id: v.id,
            targets: v.nodes.map((n) => n.target),
          })),
          [],
        );
      }
    }
    await page.goto(`http://127.0.0.1:3000/${locale}/products/bubbles-honey`);
    const image = page.locator(".f-detail-image");
    await expect(image).toHaveAttribute(
      "src",
      /\/media\/.*bubbles-cutout-honey.webp/,
    );
    await expect(page.locator(".f-product-gallery img")).not.toHaveCount(0);
    assert.equal(
      await image.evaluate((i) => getComputedStyle(i).transform),
      "none",
    );
    assert.deepEqual(errors, []);
    await ctx.close();
    console.log(
      `PASS brand media ${locale}: six widths, real image bytes, no furniture images, logos/icon, no RTL package mirroring, gallery, axe.`,
    );
  }
} finally {
  await browser.close();
}
