import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const api = "http://127.0.0.1:9000",
  base = "http://127.0.0.1:3001",
  shop = "http://127.0.0.1:3000";
const accounts = JSON.parse(readFileSync(".local/accounts.json"));
const { token } = await fetch(`${api}/auth/user/emailpass`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(accounts.admin),
}).then((r) => r.json());
assert.ok(token);
async function admin(path, body, method) {
  const r = await fetch(`${api}/admin${path}`, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.equal(r.status, 200);
  return r.json();
}
const browser = await launchBrowser();
const ids = [];
async function save(page, form, button, expected = "saved=media") {
  const response = page.waitForResponse(
    (r) => r.request().method() === "POST" && r.url().includes("/products/"),
  );
  await form.getByRole("button", { name: button, exact: true }).click();
  await response;
  await page.waitForURL((u) => u.search.includes(expected));
  await page.waitForLoadState("networkidle");
  await page.reload();
}
try {
  for (const locale of ["en", "ar"]) {
    const ar = locale === "ar",
      ctx = await browser.newContext(),
      page = await ctx.newPage();
    const handle = `media-check-${randomUUID()}`;
    const { products: fixtures } = await admin("/products?limit=1");
    const fixture = (await admin(`/products/${fixtures[0].id}`)).product;
    const { product } = await admin("/products", {
      title: "Media verification",
      handle,
      status: "draft",
      sales_channels: fixture.sales_channels.map((c) => ({ id: c.id })),
      shipping_profile_id: fixture.shipping_profile_id,
      options: [{ title: "Size", values: ["Default"] }],
      variants: [
        {
          title: "Default",
          sku: `MEDIA_${randomUUID()}`,
          options: { Size: "Default" },
          prices: [{ currency_code: "sar", amount: 10 }],
          manage_inventory: false,
        },
      ],
    });
    ids.push(product.id);
    await page.goto(`${base}/${locale}/login`);
    await page.locator("[name=email]").fill(accounts.admin.email);
    await page.locator("[name=password]").fill(accounts.admin.password);
    await page.locator("form button").click();
    await page.waitForURL(`${base}/${locale}`);
    await page.goto(`${base}/${locale}/products/${product.id}`);
    const upload = () => page.locator("#media > form");
    await upload()
      .locator("[name=file]")
      .setInputFiles({
        name: "fake.jpg",
        mimeType: "image/jpeg",
        buffer: Buffer.from("not an image"),
      });
    await save(
      page,
      upload(),
      ar ? "رفع وإضافة" : "Upload & attach",
      "error=media",
    );
    assert.equal(
      (await admin(`/products/${product.id}`)).product.images.length,
      0,
    );
    for (const name of ["honey", "lavander"]) {
      await upload()
        .locator("[name=file]")
        .setInputFiles(`assets/bubbles-products/bubbles-${name}.jpeg`);
      await save(page, upload(), ar ? "رفع وإضافة" : "Upload & attach");
    }
    let p = (await admin(`/products/${product.id}`)).product;
    assert.equal(p.images.length, 2);
    const first = p.images[0].url,
      second = p.images[1].url;
    assert.equal(p.thumbnail, first);
    for (const img of await page.locator("#media img").all()) {
      await expect(img).toBeVisible();
      assert.ok(await img.evaluate((i) => i.complete && i.naturalWidth > 0));
      assert.ok((await img.getAttribute("src")).startsWith("/media/"));
    }
    const stale = await ctx.newPage();
    await stale.goto(`${base}/${locale}/products/${product.id}`);
    await save(
      page,
      page.locator(".m-media-grid article").last().locator("form").first(),
      ar ? "للأعلى" : "Move up",
    );
    p = (await admin(`/products/${product.id}`)).product;
    assert.equal(p.images[0].url, second);
    await save(
      stale,
      stale.locator(".m-media-grid article").last().locator("form").first(),
      ar ? "تعيين الرئيسية" : "Set thumbnail",
      "error=media",
    );
    assert.equal(
      (await admin(`/products/${product.id}`)).product.thumbnail,
      first,
    );
    await stale.close();
    await save(
      page,
      page.locator(".m-media-grid article").first().locator("form").first(),
      ar ? "تعيين الرئيسية" : "Set thumbnail",
    );
    assert.equal(
      (await admin(`/products/${product.id}`)).product.thumbnail,
      second,
    );
    for (const width of [320, 390, 768, 820, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `media overflow ${locale}/${width}`,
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
    );
    await admin(`/products/${product.id}`, { status: "published" });
    const sf = await ctx.newPage();
    await sf.goto(`${shop}/${locale}/products/${handle}`);
    await expect(sf.locator(".f-detail-image")).toHaveAttribute(
      "src",
      `/media/${second.split("/").pop()}`,
    );
    await expect(sf.locator(".f-product-gallery img")).toHaveCount(1);
    assert.ok(
      await sf
        .locator(".f-detail-image")
        .evaluate((i) => i.complete && i.naturalWidth > 0),
    );
    await page.locator("h1").click();
    await page.screenshot({
      path: `.local/ui-checks/media-${locale}.png`,
      fullPage: true,
    });
    let remove = page
      .locator(".m-media-grid article")
      .first()
      .locator("form")
      .last();
    await remove.locator("[name=confirm]").check();
    await save(page, remove, ar ? "إزالة الصورة" : "Remove image");
    p = (await admin(`/products/${product.id}`)).product;
    assert.equal(p.images.length, 1);
    assert.equal(p.thumbnail, first);
    remove = page
      .locator(".m-media-grid article")
      .first()
      .locator("form")
      .last();
    await remove.locator("[name=confirm]").check();
    await save(page, remove, ar ? "إزالة الصورة" : "Remove image");
    p = (await admin(`/products/${product.id}`)).product;
    assert.equal(p.images.length, 0);
    assert.equal(p.thumbnail, null);
    await ctx.close();
    console.log(
      `PASS media ${locale}: staff upload, invalid signature rejected, two images/order/thumbnail, stale edit rejection, preview-safe image bytes, storefront gallery, detach/last thumbnail reset, six widths/axe.`,
    );
  }
} finally {
  await browser.close();
  for (const id of ids) await admin(`/products/${id}`, undefined, "DELETE");
}
