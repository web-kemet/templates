import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const browser = await launchBrowser();
try {
  for (const locale of ["en", "ar"]) {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" && /hydrat|didn't match/i.test(m.text()))
        errors.push(m.text());
    });
    await page.goto(`http://127.0.0.1:3000/${locale}`, {
      waitUntil: "networkidle",
    });
    const hero = page.locator(".f-paired-hero"),
      swiper = page.locator(".f-product-swiper").first();
    await expect(
      hero.locator(".f-hero-products img[data-active=true]"),
    ).toHaveAttribute("src", "/bubbles/hero-honey.webp");
    await expect(hero.locator(".f-hero-backgrounds img")).toHaveCount(6);
    await expect(
      hero.locator(".f-hero-backgrounds img[data-active=true]"),
    ).toHaveAttribute("src", /honey-pot-on-yellow/);
    await expect(swiper.locator(".f-showcase-product-nav button")).toHaveCount(
      6,
    );
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${locale} overflow ${width}`,
      );
    }
    await hero.locator(".f-slide-dots button").nth(1).click();
    await expect(
      hero.locator(".f-hero-products img[data-active=true]"),
    ).toHaveAttribute("src", "/bubbles/aloe-vera.webp");
    await expect(
      hero.locator(".f-hero-backgrounds img[data-active=true]"),
    ).toHaveAttribute("src", /aloever-on-white/);
    await expect(hero.locator(".f-motion-toggle")).toBeDisabled();
    await page.evaluate(() => window.scrollTo(0, 250));
    assert.equal(
      await hero
        .locator(".f-hero-backgrounds")
        .evaluate((el) => getComputedStyle(el).transform),
      "none",
    );
    assert.equal(
      await hero
        .locator(".f-hero-products img")
        .first()
        .evaluate((el) => getComputedStyle(el).transitionDuration),
      "0s",
    );
    await expect(swiper.locator(".f-slide-dots button")).toHaveCount(6);
    for (let i = 0; i < 6; i++) {
      await swiper.locator(".f-slide-dots button").nth(i).click();
      await expect(
        swiper.locator(".f-showcase-images img[data-active=true]"),
      ).toHaveCount(1);
      await expect(swiper.locator("h2")).not.toBeEmpty();
    }
    await swiper.locator(".f-slide-dots button").first().click();
    await swiper.locator(".f-slide-dots button").first().focus();
    await page.keyboard.press(locale === "ar" ? "ArrowLeft" : "ArrowRight");
    await expect(swiper.locator(".f-slide-dots button").nth(1)).toHaveAttribute(
      "aria-current",
      "true",
    );
    await swiper.locator(".f-product-stage").dispatchEvent("touchstart", {
      changedTouches: [{ identifier: 1, clientX: 300, clientY: 200 }],
    });
    await swiper.locator(".f-product-stage").dispatchEvent("touchend", {
      changedTouches: [
        { identifier: 1, clientX: locale === "ar" ? 400 : 100, clientY: 205 },
      ],
    });
    await expect(swiper.locator(".f-slide-dots button").nth(2)).toHaveAttribute(
      "aria-current",
      "true",
    );
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      axe.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => n.target),
      })),
      [],
    );
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({
      path: `.local/ui-checks/hero-media-${locale}.png`,
      fullPage: false,
    });
    assert.deepEqual(errors, []);
    await ctx.close();
    console.log(
      `PASS ${locale}: paired manual slides, six product showcase, keyboard/swipe, five widths, reduced motion, axe, hydration.`,
    );
  }
  const ctx = await browser.newContext({ reducedMotion: "no-preference" });
  const page = await ctx.newPage();
  await page.goto("http://127.0.0.1:3000/en", { waitUntil: "networkidle" });
  await page.mouse.move(0, 0);
  const hero = page.locator(".f-paired-hero");
  await expect(hero.locator(".f-slide-dots button").nth(1)).toHaveAttribute(
    "aria-current",
    "true",
    { timeout: 15000 },
  );
  await hero.hover();
  let active = await hero
    .locator(".f-slide-dots button[aria-current=true]")
    .getAttribute("aria-label");
  await page.waitForTimeout(6100);
  assert.equal(
    await hero
      .locator(".f-slide-dots button[aria-current=true]")
      .getAttribute("aria-label"),
    active,
  );
  await page.mouse.move(0, 0);
  await hero.locator(".f-motion-toggle").click();
  await page.mouse.move(0, 0);
  await hero.locator(".f-motion-toggle").blur();
  await page.waitForTimeout(6100);
  assert.equal(
    await hero
      .locator(".f-slide-dots button[aria-current=true]")
      .getAttribute("aria-label"),
    active,
  );
  await page.evaluate(() => scrollTo(0, 220));
  await page.waitForTimeout(150);
  assert.notEqual(
    await hero.evaluate((el) => el.style.getPropertyValue("--hero-scroll")),
    "0px",
  );
  await ctx.close();
  console.log(
    "PASS motion: auto-cycle, hover pause, explicit pause and scroll-linked depth.",
  );
} finally {
  await browser.close();
}
