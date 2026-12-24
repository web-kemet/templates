import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const base = "http://127.0.0.1:3001",
  shop = "http://127.0.0.1:3000",
  api = "http://127.0.0.1:9000";
const accounts = JSON.parse(readFileSync(".local/accounts.json", "utf8"));
const handles = [];
const auth = await fetch(`${api}/auth/user/emailpass`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(accounts.admin),
}).then((r) => r.json());
assert.ok(auth.token, "local test admin");
const adminHeaders = { authorization: `Bearer ${auth.token}` };
const browser = await launchBrowser();
async function axe(page) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    result.violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => n.target),
    })),
    [],
  );
}
async function login(page, locale, credentials = accounts.admin) {
  await page.goto(`${base}/${locale}/login`);
  const form = page.locator(".m-login form");
  await form.locator("[name=email]").fill(credentials.email);
  await form.locator("[name=password]").fill(credentials.password);
  await form.getByRole("button").click();
}
async function checks(page, label) {
  for (const width of [320, 390, 768, 820, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `overflow ${label}/${width}`,
    );
  }
  await axe(page);
}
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
    await page.goto(`${base}/${locale}/products/new`);
    assert.equal(new URL(page.url()).pathname, `/${locale}/login`);
    await checks(page, `${locale}/login`);
    await login(page, locale, accounts.customer);
    await page.waitForURL("**/login?error=auth");
    await expect(page.locator(".m-login [role=alert]")).toBeVisible();
    assert.equal(
      (await context.cookies()).some((c) => c.name === "bubbles-merchant"),
      false,
    );
    await login(page, locale);
    await page.waitForURL(`${base}/${locale}`);
    const cookie = (await context.cookies()).find(
      (c) => c.name === "bubbles-merchant",
    );
    assert.equal(cookie.httpOnly, true);
    assert.equal(cookie.sameSite, "Lax");
    assert.ok(
      !(await page.evaluate(() => document.cookie)).includes(
        "bubbles-merchant",
      ),
    );
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    const response = await page.reload();
    assert.match(response.headers()["cache-control"] || "", /private|no-store/);
    await checks(page, `${locale}/overview`);
    await page.goto(`${base}/${locale}/products`);
    await checks(page, `${locale}/products`);
    await page
      .locator(".m-filters select[name=status]")
      .selectOption("published");
    await page.locator(".m-filters button").click();
    await page.waitForLoadState("networkidle");
    assert.ok(
      (await page.locator("tbody tr").count()) > 0,
      "published filter returns live products",
    );
    assert.equal(await page.locator(".m-main [role=alert]").count(), 0);

    await page.goto(`${base}/${locale}/products/new`);
    await checks(page, `${locale}/create`);
    const handle = `merchant-check-${randomUUID()}`;
    handles.push(handle);
    const form = page.locator(".m-product-form");
    for (const [name, value] of Object.entries({
      title_ar: "منتج اختبار التاجر",
      title_en: "Merchant test product",
      handle,
      description_ar: "وصف تجريبي",
      description_en: "Development merchant test only",
      sku: `TEST_${randomUUID().replaceAll("-", "")}`,
      price: "19.95",
    }))
      await form.locator(`[name=${name}]`).fill(value);
    await form.locator('button[type="submit"]').click();
    await page.waitForURL(/\/products\/prod_[a-zA-Z0-9]+\?saved=created/);
    const id = new URL(page.url()).pathname.split("/").pop();
    await expect(page.getByTestId("product-status")).toHaveText(
      ar ? "مسودة" : "Draft",
    );
    await checks(page, `${locale}/edit`);
    const publicPage = await context.newPage();
    let res = await publicPage.goto(`${shop}/${locale}/products/${handle}`);
    assert.equal(res.status(), 404, "draft hidden from storefront");
    const edit = page.locator(".m-product-form");
    await edit.locator("[name=title_en]").fill("Edited merchant product");
    await edit
      .locator("[name=description_en]")
      .fill("Updated product description");
    await edit.locator('button[type="submit"]').click();
    await page.waitForURL("**/?saved=updated".replace("/?", "?"));
    await page.reload();
    await expect(page.locator("[name=title_en]")).toHaveValue(
      "Edited merchant product",
    );
    const publish = page.locator(".m-lifecycle form").first();
    await publish.locator("[name=confirm]").check();
    await publish.getByRole("button").click();
    await page.waitForURL("**/?saved=status".replace("/?", "?"));
    await expect(page.getByTestId("product-status")).toHaveText(
      ar ? "منشور" : "Published",
    );
    res = await publicPage.goto(`${shop}/${locale}/products/${handle}`, {
      waitUntil: "networkidle",
    });
    assert.equal(res.status(), 200);
    await expect(
      publicPage.locator(".f-product-options button"),
    ).toBeDisabled();
    assert.equal(
      await publicPage.locator("h2").first().innerText(),
      ar ? "منتج اختبار التاجر" : "Edited merchant product",
    );
    await page.screenshot({
      path: `.local/ui-checks/merchant-edit-${locale}.png`,
      fullPage: true,
    });
    // A wrong deletion confirmation must not delete the product.
    const remove = page.locator(".m-danger form");
    await remove.locator("[name=confirm_handle]").fill("not-the-handle");
    await remove.getByRole("button").click();
    await page.waitForURL("**/?error=delete".replace("/?", "?"));
    await expect(page.locator(".m-main [role=alert]")).toBeVisible();
    assert.equal(
      (await fetch(`${api}/admin/products/${id}`, { headers: adminHeaders }))
        .status,
      200,
    );
    const unpublish = page.locator(".m-lifecycle form").first();
    await unpublish.locator("[name=confirm]").check();
    await unpublish.getByRole("button").click();
    await page.waitForURL("**/?saved=status".replace("/?", "?"));
    await expect(page.getByTestId("product-status")).toHaveText(
      ar ? "مسودة" : "Draft",
    );
    res = await publicPage.goto(`${shop}/${locale}/products/${handle}`);
    assert.equal(res.status(), 404);
    // A stale edit form loses access immediately after logout.
    const stale = await context.newPage();
    await stale.goto(`${base}/${locale}/products/${id}`);
    await page.locator(".m-top-actions form").getByRole("button").click();
    await page.waitForURL("**/login?signedout=1");
    assert.equal(
      (await context.cookies()).some((c) => c.name === "bubbles-merchant"),
      false,
    );
    await stale.locator('.m-product-form button[type="submit"]').click();
    await stale.waitForURL((url)=>url.pathname.endsWith("/login"));
    await stale.close();
    await login(page, locale);
    await page.waitForURL(`${base}/${locale}`);
    await page.goto(`${base}/${locale}/products/${id}`);
    const del = page.locator(".m-danger form");
    await del.locator("[name=confirm_handle]").fill(handle);
    await del.getByRole("button").click();
    await page.waitForURL("**/products?saved=deleted");
    assert.equal(
      (await fetch(`${api}/admin/products/${id}`, { headers: adminHeaders }))
        .status,
      404,
    );
    await page.locator(".m-filters input[name=q]").fill("منتج اختبار التاجر");
    await page.locator(".m-filters button").click();
    await page.waitForLoadState("networkidle");
    await expect(page.locator("tbody tr")).toHaveCount(0);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${base}/${locale}`);
    await page
      .getByRole("button", {
        name: ar ? "قائمة الإدارة" : "Workspace menu",
        exact: true,
      })
      .click();
    await page.getByRole("dialog").waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    assert.deepEqual(errors, []);
    await context.close();
    const noJS = await browser.newContext({ javaScriptEnabled: false });
    const np = await noJS.newPage();
    await login(np, locale);
    await np.waitForURL(`${base}/${locale}`);
    await expect(np.locator("h1")).toBeVisible();
    await noJS.close();
    console.log(
      `PASS merchant ${locale}: auth guards/customer rejection, staff cookie/private page, six widths/axe, create draft, edit, publish visibility/zero stock, unpublish, confirmed delete, stale-action guard, search, mobile drawer, no-JS login, no hydration errors.`,
    );
  }
} finally {
  await browser.close();
  for (const handle of handles) {
    const result = await fetch(
      `${api}/admin/products?handle=${encodeURIComponent(handle)}`,
      { headers: adminHeaders },
    ).then((r) => r.json());
    for (const p of result.products || [])
      if (p.handle === handle && handle.startsWith("merchant-check-")) {
        const r = await fetch(`${api}/admin/products/${p.id}`, {
          method: "DELETE",
          headers: adminHeaders,
        });
        assert.equal(r.status, 200, "clean up test product");
      }
  }
}
