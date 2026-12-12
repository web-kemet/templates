import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const a = JSON.parse(readFileSync(".local/accounts.json"));
const { token } = await fetch("http://127.0.0.1:9000/auth/user/emailpass", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(a.admin),
}).then((r) => r.json());
async function api(path, body, method) {
  const r = await fetch("http://127.0.0.1:9000/admin" + path, {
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
try {
  for (const locale of ["en", "ar"]) {
    const { product } = await api("/products", {
      title: "Unpriced draft regression",
      handle: "unpriced-check-" + randomUUID(),
      status: "draft",
      options: [{ title: "Option", values: ["Standard"] }],
      variants: [
        {
          title: "Standard",
          sku: "CHECK-" + randomUUID(),
          manage_inventory: true,
          options: { Option: "Standard" },
          prices: [],
        },
      ],
    });
    const ctx = await browser.newContext();
    try {
      const page = await ctx.newPage();
      await ctx.addCookies([
        {
          name: "bubbles-merchant",
          value: token,
          url: "http://127.0.0.1:3001",
          httpOnly: true,
          sameSite: "Lax",
        },
      ]);
      await page.goto(`http://127.0.0.1:3001/${locale}/products/${product.id}`);
      const card = page.locator(".m-variant").first();
      await card.locator("summary").click();
      let form = card.locator(".m-variant-edit");
      await form.locator("[name=title]").fill("Confirmed option");
      await form.locator("[name=confirm]").check();
      await Promise.all([
        page.waitForResponse(
          (r) =>
            r.request().method() === "POST" &&
            new URL(r.url()).pathname.includes("/products/"),
        ),
        form.locator("button").click(),
      ]);
      await page.waitForURL("**?saved=variant#variants");
      let detail = (
        await api(
          `/products/${product.id}?fields=*variants.prices,*variants.inventory_items.inventory.location_levels`,
        )
      ).product;
      assert.equal(detail.variants[0].prices.length, 0);
      assert.equal(detail.variants[0].title, "Confirmed option");
      await page.reload();
      if ((await card.getAttribute("open")) === null)
        await card.locator("summary").click();
      form = card.locator(".m-variant-edit");
      await form.locator("[name=initialize_price]").check();
      await form.locator("[name=price]").fill("31.50");
      await form.locator("[name=confirm]").check();
      const axe = await new AxeBuilder({ page })
        .include(".m-variant-edit")
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      assert.deepEqual(
        axe.violations.map((v) => v.id),
        [],
      );
      await Promise.all([
        page.waitForResponse(
          (r) =>
            r.request().method() === "POST" &&
            new URL(r.url()).pathname.includes("/products/"),
        ),
        form.locator("button").click(),
      ]);
      await page.waitForURL("**?saved=variant#variants");
      await page.reload();
      detail = (
        await api(
          `/products/${product.id}?fields=*variants.prices,*variants.inventory_items.inventory.location_levels`,
        )
      ).product;
      assert.equal(detail.status, "draft");
      assert.equal(detail.variants[0].prices.length, 1);
      assert.equal(detail.variants[0].prices[0].currency_code, "sar");
      assert.equal(detail.variants[0].prices[0].amount, 31.5);
      assert.ok(
        detail.variants[0].inventory_items.every(
          (i) => !i.inventory.location_levels.length,
        ),
      );
      if ((await card.getAttribute("open")) === null)
        await card.locator("summary").click();
      form = card.locator(".m-variant-edit");
      await form.evaluate((el) => {
        for (const [name, value] of [
          ["initialize_price", "yes"],
          ["price", "1"],
        ]) {
          const i = document.createElement("input");
          i.type = "hidden";
          i.name = name;
          i.value = value;
          el.append(i);
        }
      });
      await form.locator("[name=confirm]").check();
      await Promise.all([
        page.waitForResponse(
          (r) =>
            r.request().method() === "POST" &&
            new URL(r.url()).pathname.includes("/products/"),
        ),
        form.locator("button").click(),
      ]);
      await page.waitForURL("**?error=variant#variants");
      detail = (await api(`/products/${product.id}?fields=*variants.prices`))
        .product;
      assert.equal(detail.variants[0].prices[0].amount, 31.5);
      console.log(
        `PASS initial SAR price ${locale}: unchecked preserves unpriced draft, explicit first price persists, no stock/publication, stale initialization rejected, axe.`,
      );
    } finally {
      await ctx.close();
      await api(`/products/${product.id}`, undefined, "DELETE");
    }
  }
} finally {
  await browser.close();
}
