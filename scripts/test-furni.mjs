import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const browser = await launchBrowser();
try {
  for (const locale of ["en", "ar"]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" && /hydration|didn't match/i.test(m.text()))
        errors.push(m.text());
    });
    for (const route of [
      "",
      "shop",
      "about",
      "blog",
      "contact",
      "cart",
      "checkout",
      "thankyou",
      "account",
      "article?story=1.5",
      "product?handle=bubbles-olive",
    ]) {
      const response = await page.goto(
        `http://127.0.0.1:3000/${locale}/${route}`,
        { waitUntil: "networkidle" },
      );
      assert.equal(response.status(), 200, `${locale}/${route}`);
      assert.equal(await page.locator("h1").count(), 1);
      if (route.startsWith("product?"))
        assert.equal(
          await page.locator(".f-detail").count(),
          1,
          "live product details",
        );
      for (const width of [320, 390, 768, 820, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          `overflow ${locale}/${route}/${width}`,
        );
      }
      const axe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      assert.deepEqual(
        axe.violations.map((v) => ({
          id: v.id,
          targets: v.nodes.map((n) => n.target),
        })),
        [],
        `axe ${locale}/${route}`,
      );
    }
    await page.goto(`http://127.0.0.1:3000/${locale}`);
    await page.setViewportSize({ width: 1440, height: 1000 });
    const card = page.locator(".f-product").first();
    const image = card.locator("img");
    const before = await image.evaluate((el) =>
      parseFloat(getComputedStyle(el).top),
    );
    await card.hover();
    await expect
      .poll(() => image.evaluate((el) => parseFloat(getComputedStyle(el).top)))
      .toBe(before - 25);
    await expect(card.locator(".f-plus")).toHaveCSS("opacity", "1");
    await page.screenshot({
      path: `.local/ui-checks/furni-${locale}-desktop.png`,
      fullPage: true,
    });
    await card.locator(".f-plus").click();
    await expect(
      page
        .locator(".f-add-feedback[role=status]")
        .filter({ hasText: locale === "ar" ? "أُضيف" : "Item added" }),
    ).toBeVisible();
    await page.locator(".f-add-feedback a").click();
    await page.waitForLoadState("networkidle");
    assert.equal(await page.locator("tbody tr").count(), 1, "add to cart");
    await page.locator(".f-quantity form").last().getByRole("button").click();
    await page.waitForLoadState("networkidle");
    await expect(page.locator(".f-quantity>span")).toHaveText("2");
    await page.locator("input[name=coupon]").fill("WELCOME10");
    await page
      .locator("input[name=coupon]")
      .locator("..")
      .locator("..")
      .getByRole("button")
      .click();
    await page.waitForLoadState("networkidle");
    const totals = await page.locator(".f-totals").textContent();
    assert.ok(
      !/NaN|undefined/.test(await page.locator("main").innerText()),
      "all line and cart totals are numeric",
    );
    assert.ok(totals.includes("-") || totals.includes("−"), "discount applied");
    await page.reload();
    await expect(page.locator(".f-quantity>span")).toHaveText("2");
    await page.goto(`http://127.0.0.1:3000/${locale}/checkout`, {
      waitUntil: "networkidle",
    });
    for (const [name, value] of Object.entries({
      first_name: "Development",
      last_name: "Test",
      address_1: "Development test address",
      city: "Riyadh",
      postal_code: "12345",
      email: "furni-test@example.com",
    }))
      await page.locator(`input[name=${name}]`).fill(value);
    await page.locator(".f-address").getByRole("button").click();
    await page.waitForURL("**/checkout?saved=address");
    await page.waitForLoadState("networkidle");
    assert.ok(
      (await page.locator(".f-shipping").count()) > 0,
      "shipping options",
    );
    await page.locator(".f-shipping").first().getByRole("button").click();
    await page.waitForURL("**/checkout?saved=shipping");
    await page.waitForLoadState("networkidle");
    assert.equal(
      await page.locator(".f-panel button:disabled").count(),
      1,
      "payment remains unavailable",
    );
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      axe.violations.map((v) => v.id),
      [],
    );
    await page.goto(`http://127.0.0.1:3000/${locale}/cart`);
    assert.ok(
      !/NaN|undefined/.test(await page.locator("main").innerText()),
      "post-shipping totals numeric",
    );
    await page.screenshot({
      path: `.local/ui-checks/furni-cart-${locale}.png`,
      fullPage: true,
    });
    await page.locator(".f-remove").click();
    await page.waitForLoadState("networkidle");
    await expect(page.locator(".f-empty")).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`http://127.0.0.1:3000/${locale}`);
    await page.locator("summary").click();
    await expect(page.locator(".f-mobile-nav nav")).toBeVisible();
    await page.screenshot({
      path: `.local/ui-checks/furni-${locale}-mobile.png`,
      fullPage: true,
    });
    assert.deepEqual(errors, []);
    await context.close();
    console.log(
      `PASS Furni ${locale}: 11 routes × 6 widths; axe; hover lift/plus; live Medusa add/quantity/coupon/persistence/remove; address/tax/shipping; no payment; mobile menu; no hydration errors.`,
    );
  }
} finally {
  await browser.close();
}
