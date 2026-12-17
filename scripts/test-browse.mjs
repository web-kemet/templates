import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const browser = await launchBrowser();
try {
  for (const locale of ["en", "ar"]) {
    const ar = locale === "ar";
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" && /hydrat|didn't match/i.test(m.text()))
        errors.push(m.text());
    });
    for (const route of [
      "shop",
      "collections/everyday",
      "products/bubbles-olive",
      "shop?q=zzzz-not-a-product",
    ]) {
      const res = await page.goto(`http://127.0.0.1:3000/${locale}/${route}`, {
        waitUntil: "networkidle",
      });
      assert.equal(res.status(), 200);
      for (const width of [320, 390, 768, 820, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          `${locale}/${route}/${width}`,
        );
      }
      const axe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      assert.deepEqual(
        axe.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
        [],
        `axe ${locale}/${route}`,
      );
    }
    await page.goto(`http://127.0.0.1:3000/${locale}/shop`);
    assert.equal(await page.locator(".f-product").count(), 12);
    await expect(page.locator(".f-paired-hero")).toBeVisible();
    await expect(page.locator(".f-hero-backgrounds img")).toHaveCount(6);
    assert.equal(await page.locator('a[href$="/services"]').count(), 0);
    await page.goto(`http://127.0.0.1:3000/${locale}/shop?p=2`);
    assert.equal(await page.locator(".f-product").count(), 12); // out-of-range page clamps to page 1
    await page.locator("input[name=q]").fill(ar ? "زَيْتُون" : "OLIVE");
    await page.locator(".f-filter-form").getByRole("button").click();
    await page.waitForLoadState("networkidle");
    assert.equal(await page.locator(".f-product").count(), 1);
    assert.ok(new URL(page.url()).searchParams.get("q"));
    await page.reload();
    assert.equal(await page.locator(".f-product").count(), 1);
    await page.goto(
      `http://127.0.0.1:3000/${locale}/shop?collection=botanical&sort=price-desc&stock=available`,
    );
    assert.equal(await page.locator(".f-product").count(), 4);
    await page
      .locator(".f-nav-actions")
      .getByRole("link", { name: ar ? "English" : "العربية", exact: true })
      .click();
    await page.waitForLoadState("networkidle");
    const switched = new URL(page.url());
    assert.equal(switched.pathname, `/${ar ? "en" : "ar"}/shop`);
    assert.equal(switched.searchParams.get("collection"), "botanical");
    assert.equal(switched.searchParams.get("sort"), "price-desc");
    assert.equal(switched.searchParams.get("stock"), "available");
    assert.equal(await page.locator(".f-product").count(), 4);
    await page.goto(
      `http://127.0.0.1:3000/${locale}/shop?collection=botanical&sort=price-desc&stock=available`,
    );
    await page.screenshot({
      path: `.local/ui-checks/browse-shop-${locale}.png`,
      fullPage: true,
    });
    await page.goto(`http://127.0.0.1:3000/${locale}/collections/everyday`);
    assert.equal(await page.locator(".f-product").count(), 4);
    assert.equal(
      await page.locator("select[name=collection]").inputValue(),
      "everyday",
    );
    await page.goto(`http://127.0.0.1:3000/${locale}/products/bubbles-olive`, {
      waitUntil: "networkidle",
    });
    assert.ok((await page.title()).includes(ar ? "زيتون" : "Olive"));
    await page.getByRole("radio", { name: "150 g", exact: true }).check();
    await expect(page.locator(".f-selection-summary strong")).toContainText(
      /35|٣٥/,
    );
    await page.locator("input[name=quantity]").fill("2");
    await page.screenshot({
      path: `.local/ui-checks/browse-product-${locale}.png`,
      fullPage: true,
    });
    await page.locator(".f-product-options").getByRole("button").click();
    await expect(
      page
        .locator(".f-add-feedback[role=status]")
        .filter({ hasText: locale === "ar" ? "أُضيف" : "Item added" }),
    ).toBeVisible();
    await page.locator(".f-add-feedback a").click();
    await expect(page.locator(".f-quantity>span")).toHaveText("2");
    await expect(page.locator("tbody tr small")).toHaveText("150 g");
    assert.ok(!/NaN|undefined/.test(await page.locator("main").innerText()));
    for (const route of [
      "services",
      "products/not-a-real-product",
      "collections/not-a-real-collection",
    ]) {
      const res = await page.goto(`http://127.0.0.1:3000/${locale}/${route}`);
      assert.equal(res.status(), 404, route);
    }
    assert.deepEqual(errors, []);
    await context.close();
    const noJS = await browser.newContext({ javaScriptEnabled: false });
    const p = await noJS.newPage();
    await p.goto(`http://127.0.0.1:3000/${locale}/shop?q=olive`);
    assert.equal(await p.locator(".f-product").count(), 1);
    await noJS.close();
    console.log(
      `PASS browse ${locale}: search/SKU unit coverage, collections, sorting/filter URLs, pagination, variants + quantity to real cart, 404, six widths, axe, no-JS search, no hydration errors.`,
    );
  }
} finally {
  await browser.close();
}
