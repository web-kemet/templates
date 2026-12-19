// Real storefront/native authentication only. Fixture credentials must belong to a private test installation.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const base = process.env.CUSTOMER_TEST_BASE_URL || "http://127.0.0.1:3000";
const fixturePath = process.env.CUSTOMER_ORDER_TEST_FIXTURE;
assert.ok(
  fixturePath,
  "Provide a private native-order fixture file; no seeded order is represented as a paid purchase",
);
const fixture = JSON.parse(readFileSync(fixturePath, "utf8"));
assert.ok(
  fixture.cases?.length && fixture.other?.email && fixture.other?.password,
  "Owned order cases and another customer's credentials are required",
);
const browser = await launchBrowser();
async function login(page, locale, credentials) {
  await page.goto(`${base}/${locale}/account`);
  const form = page.locator(".f-account-auth form");
  await form.locator("[name=email]").fill(credentials.email);
  await form.locator("[name=password]").fill(credentials.password);
  await form.getByRole("button").click();
  await page.waitForURL("**/account?saved=signin*");
}
try {
  for (const locale of ["en", "ar"])
    for (const order of fixture.cases) {
      assert.match(order.order_id, /^order_[A-Za-z0-9]+$/);
      assert.ok(order.title && order.total && order.currency);
      const context = await browser.newContext(),
        page = await context.newPage();
      await login(page, locale, order);
      const link = page.locator(
        `#orders a[href="/${locale}/account/orders/${order.order_id}"]`,
      );
      await expect(link).toBeVisible();
      await link.click();
      await expect(page.locator("h1")).toContainText(String(order.display_id));
      await expect(page.locator("main")).toContainText(order.title);
      await expect(page.locator("main")).toContainText(
        `${order.total} ${order.currency.toUpperCase()}`,
      );
      await expect(page.locator("main")).toContainText(
        locale === "ar" ? "لم تُسجل شحنة بعد." : "No shipment recorded yet.",
      );
      await expect(page.locator("form input[name=line_item_id]")).toHaveCount(
        0,
      );
      const response = await page.reload();
      assert.match(
        response.headers()["cache-control"] || "",
        /private|no-store/,
      );
      for (const width of [320, 390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          `Order detail overflow ${locale}/${width}`,
        );
      }
      const axe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      assert.deepEqual(
        axe.violations.map((v) => v.id),
        [],
      );
      const other = await browser.newContext(),
        otherPage = await other.newPage();
      await login(otherPage, locale, fixture.other);
      await expect(
        otherPage.locator(
          `#orders a[href="/${locale}/account/orders/${order.order_id}"]`,
        ),
      ).toHaveCount(0);
      await otherPage.goto(
        `${base}/${locale}/account/orders/${order.order_id}`,
      );
      await expect(otherPage.locator("main [role=alert]")).toBeVisible();
      assert.equal(
        (await otherPage.locator("main").innerText()).includes(order.title),
        false,
      );
      await other.close();
      const anonymous = await browser.newContext(),
        anon = await anonymous.newPage();
      await anon.goto(`${base}/${locale}/account/orders/${order.order_id}`);
      await expect(anon).toHaveURL(`${base}/${locale}/account`);
      await anonymous.close();
      const noJS = await browser.newContext({ javaScriptEnabled: false }),
        np = await noJS.newPage();
      await login(np, locale, order);
      await np.goto(`${base}/${locale}/account/orders/${order.order_id}`);
      await expect(np.locator("main")).toContainText(order.title);
      await noJS.close();
      await context.close();
      console.log(
        `PASS populated owned order ${locale}: native login/history/detail/exact totals, unshipped return disabled, cross-customer/anonymous rejection, no-JS detail, responsive/axe. Fixture order, not paid purchase or shipment/return execution acceptance.`,
      );
    }
} finally {
  await browser.close();
}
