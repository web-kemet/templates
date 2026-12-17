import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const base = "http://127.0.0.1:3000",
  api = "http://127.0.0.1:9000";
const accounts = JSON.parse(readFileSync(".local/accounts.json"));
const { token } = await fetch(api + "/auth/user/emailpass", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(accounts.admin),
}).then((r) => r.json());
assert.ok(token);
let key;
async function request(path, body, store = false, method) {
  const r = await fetch(api + (store ? "/store" : "/admin") + path, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      "content-type": "application/json",
      ...(store
        ? { "x-publishable-api-key": key }
        : { authorization: `Bearer ${token}` }),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.equal(r.status, 200, `${path}: ${r.status}`);
  return r.json();
}
key = (await request("/api-keys?type=publishable")).api_keys.find(
  (k) => k.title === "bubbles development",
).token;
const region = (await request("/regions", undefined, true)).regions.find(
  (r) => r.currency_code === "sar",
);
// Dedicated stock fixture: never change seeded products or their inventory.
const channel = (await request("/sales-channels")).sales_channels.find(
  (c) => c.name === "bubbles storefront",
);
const channels = (await request("/sales-channels")).sales_channels;
const location = (await request("/stock-locations")).stock_locations.find(
  (l) => l.name === "bubbles demo warehouse",
);
const profile = (await request("/shipping-profiles")).shipping_profiles.find(
  (p) => p.type === "default",
);
const { product: created } = await request("/products", {
  title: "Cart regression soap",
  handle: "cart-check-" + randomUUID(),
  status: "published",
  shipping_profile_id: profile.id,
  sales_channels: [{ id: (channel || channels[0]).id }],
  options: [{ title: "Size", values: ["100 g"] }],
  variants: [
    {
      title: "100 g",
      sku: "CART-" + randomUUID(),
      options: { Size: "100 g" },
      manage_inventory: true,
      allow_backorder: false,
      prices: [{ amount: 25, currency_code: "sar" }],
    },
  ],
});
const { product } = await request(
  `/products/${created.id}?fields=+variants.inventory_items.inventory_item_id`,
);
const variant = product.variants[0];
const inventoryId = variant.inventory_items[0].inventory_item_id;
await request(`/inventory-items/${inventoryId}/location-levels`, {
  location_id: location.id,
  stocked_quantity: 3,
});
const code =
  "CART_" + randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase();
const { promotion } = await request("/promotions", {
  code,
  type: "standard",
  status: "active",
  is_automatic: false,
  application_method: {
    type: "percentage",
    target_type: "order",
    allocation: "across",
    value: 15,
  },
});
const browser = await launchBrowser();
try {
  for (const locale of ["en", "ar"]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error" && /hydrat|didn't match/i.test(m.text()))
        errors.push(m.text());
    });
    await page.goto(`${base}/${locale}/cart`);
    await expect(page.locator(".f-empty")).toBeVisible();
    await page.goto(`${base}/${locale}/products/${product.handle}`);
    await page.locator(`[name=variant][value="${variant.id}"]`).check();
    await page.locator(".f-product-options button[type=submit]").click();
    await expect(
      page.locator(".f-product-options [role=status]"),
    ).toContainText(locale === "ar" ? "أُضيف" : "Item added");
    await page.locator(".f-product-options .f-add-feedback a").click();
    const cartId = (await context.cookies()).find(
      (c) => c.name === "bubbles-cart-preview" || c.name === "bubbles-cart",
    ).value;
    const cart = async () =>
      (await request(`/carts/${cartId}`, undefined, true)).cart;
    const row = page.locator(".f-cart-table tbody tr");
    await expect(row).toHaveCount(1);
    assert.equal((await cart()).items[0].quantity, 1);
    await Promise.all([
      page.waitForResponse(
        (r) =>
          r.request().method() === "POST" &&
          new URL(r.url()).pathname.endsWith("/cart"),
      ),
      row.locator(".f-quantity form").last().locator("button").click(),
    ]);
    await page.waitForURL("**?saved=quantity");
    assert.equal((await cart()).items[0].quantity, 2);
    await page.reload();
    await expect(row.locator(".f-quantity > span")).toHaveText("2");
    // Tamper with the submitted quantity to exercise the server boundary.
    await row
      .locator(".f-quantity form")
      .last()
      .locator("[name=quantity]")
      .evaluate((el) => (el.value = "101"));
    await Promise.all([
      page.waitForResponse(
        (r) =>
          r.request().method() === "POST" &&
          new URL(r.url()).pathname.endsWith("/cart"),
      ),
      row.locator(".f-quantity form").last().locator("button").click(),
    ]);
    await page.waitForURL("**?error=quantity");
    await page.waitForLoadState("networkidle");
    assert.equal((await cart()).items[0].quantity, 2);
    // Valid integer, but above the dedicated fixture's actual stock (3).
    await row
      .locator(".f-quantity form")
      .last()
      .locator("[name=quantity]")
      .evaluate((el) => (el.value = "4"));
    await Promise.all([
      page.waitForResponse(
        (r) =>
          r.request().method() === "POST" &&
          new URL(r.url()).pathname.endsWith("/cart"),
      ),
      row.locator(".f-quantity form").last().locator("button").click(),
    ]);
    await page.waitForURL("**?error=quantity");
    await page.waitForLoadState("networkidle");
    assert.equal((await cart()).items[0].quantity, 2);
    await page.reload();
    const coupon = () =>
      page
        .locator("form")
        .filter({ has: page.locator("input[name=coupon]:not([type=hidden])") });
    await coupon()
      .locator("[name=coupon]")
      .fill("DOES_NOT_EXIST_" + code);
    await coupon().locator("button").click();
    await page.waitForURL("**?error=coupon");
    await expect(page.locator(".f-message[role=alert]")).toBeVisible();
    await coupon().locator("[name=coupon]").fill(code);
    await coupon().locator("button").click();
    await page.waitForURL("**?saved=coupon");
    const discounted = await cart();
    assert.ok(discounted.promotions.some((p) => p.code === code));
    assert.equal(
      discounted.discount_subtotal,
      Math.round(discounted.item_subtotal * 15) / 100,
    );
    await page.reload();
    const removal = page
      .locator("form")
      .filter({ has: page.locator("input[name=coupon][type=hidden]") });
    await expect(removal).toContainText(code);
    await removal.locator("button").click();
    await page.waitForURL("**?saved=coupon-removed");
    assert.equal((await cart()).discount_total, 0);
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${locale} overflow ${width}`,
      );
    }
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      axe.violations.map((v) => v.id),
      [],
    );
    await row.locator(".f-remove").click();
    await page.waitForURL("**?saved=remove");
    await expect(page.locator(".f-empty")).toBeVisible();
    assert.equal((await cart()).items.length, 0);
    assert.deepEqual(errors, []);
    await context.close();
    const plain = await browser.newContext({ javaScriptEnabled: false });
    const plainPage = await plain.newPage();
    await plainPage.goto(`${base}/${locale}/products/${product.handle}`);
    await plainPage.locator(".f-product-options button[type=submit]").click();
    await expect(
      plainPage.locator(".f-product-options [role=status]"),
    ).toContainText(
      locale === "ar"
        ? "عرض السلّة للتحقّق من المنتجات"
        : "Open your cart to check your items",
    );
    await plainPage.locator(".f-product-options .f-add-feedback a").click();
    await expect(plainPage.locator(".f-cart-table tbody tr")).toHaveCount(1);
    await plainPage.locator(".f-remove").click();
    await plainPage.waitForURL("**?saved=remove");
    await expect(plainPage.locator(".f-empty")).toBeVisible();
    await plain.close();
    console.log(
      `PASS cart ${locale}: real product add, increase, reload, forged quantity + real stock rejection, unknown code rejection, 15% coupon + removal, line removal, empty state, five widths, axe, hydration and JavaScript-disabled add/remove.`,
    );
  }
} finally {
  await browser.close();
  await request(`/promotions/${promotion.id}`, undefined, false, "DELETE");
  await request(`/products/${product.id}`, undefined, false, "DELETE");
  await request(`/inventory-items/${inventoryId}`, undefined, false, "DELETE");
}
