import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const browser = await launchBrowser();
const base = "http://127.0.0.1:3000";
try {
  for (const locale of ["en", "ar"]) {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const page = await context.newPage();
    let release;
    const hold = new Promise((resolve) => (release = resolve));
    await page.route("**/bubbles/hero-honey.webp", async (route) => {
      await hold;
      await route.continue();
    });
    await page.goto(`${base}/${locale}`, { waitUntil: "domcontentloaded" });
    const panel = page.locator(".b-image-loader");
    await expect(panel).toBeVisible();
    await expect(panel.locator("[role=status]")).toHaveText(
      locale === "ar" ? "جارٍ تحميل الصور…" : "Loading images…",
    );
    assert.equal(
      await panel
        .locator(".b-image-loader-symbol span")
        .first()
        .evaluate((el) => getComputedStyle(el).animationName),
      "none",
    );
    const axe = await new AxeBuilder({ page })
      .include(".b-image-loader")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      axe.violations.map((v) => v.id),
      [],
    );
    release();
    await expect(panel).toHaveCount(0);
    await page.unroute("**/bubbles/hero-honey.webp");
    await page.reload({ waitUntil: "networkidle" });
    await expect(panel).toHaveCount(0);
    // A destination with an uncached, visible background must rescan.
    let releaseBackground;
    const backgroundHold = new Promise(
      (resolve) => (releaseBackground = resolve),
    );
    await page.route(
      "**/bubbles/scenes/honey-pot-on-yellow-background.webp",
      async (route) => {
        await backgroundHold;
        await route.continue();
      },
    );
    await page.goto(`${base}/${locale}/shop`, {
      waitUntil: "domcontentloaded",
    });
    await expect(panel).toBeVisible();
    await panel.locator("button").click();
    await expect(panel).toHaveCount(0);
    releaseBackground();
    await context.close();
    console.log(
      `PASS loader ${locale}: visible image hold/release, reduced motion, palette panel axe, warm reload bypass, destination rescan and dismiss.`,
    );
  }
  // Later hero slides and off-screen eager/lazy imagery do not gate the visible opening.
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  let releaseLater;
  const laterHold = new Promise((r) => (releaseLater = r));
  await page.route(
    "**/bubbles/scenes/coffee-beans-full.webp",
    async (route) => {
      await laterHold;
      await route.continue();
    },
  );
  await page.route("**/bubbles/skywash.webp", async (route) => {
    await laterHold;
    await route.continue();
  });
  await page.goto(`${base}/en`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1000);
  await expect(page.locator(".b-image-loader")).toHaveCount(0);
  releaseLater();
  await context.close();
  const failed = await browser.newContext();
  const failurePage = await failed.newPage();
  await failurePage.route("**/bubbles/hero-honey.webp", (r) => r.abort());
  await failurePage.goto(`${base}/en`, { waitUntil: "networkidle" });
  await expect(failurePage.locator(".b-image-loader")).toHaveCount(0);
  await failed.close();
  const stalled = await browser.newContext({ reducedMotion: "reduce" });
  const stalledPage = await stalled.newPage();
  let releaseStall;
  const stall = new Promise((r) => (releaseStall = r));
  await stalledPage.route("**/bubbles/hero-honey.webp", async (route) => {
    await stall;
    await route.continue();
  });
  await stalledPage.goto(`${base}/en`, { waitUntil: "domcontentloaded" });
  await expect(stalledPage.locator(".b-image-loader")).toBeVisible();
  await expect(stalledPage.locator(".b-image-loader")).toHaveCount(0, {
    timeout: 10000,
  });
  releaseStall();
  await stalled.close();
  console.log(
    "PASS loader boundaries: inactive/off-screen imagery ignored, image failure clears, stalled request capped at eight seconds.",
  );
} finally {
  await browser.close();
}
