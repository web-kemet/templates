import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const api = "http://127.0.0.1:9000",
  dashboard = "http://127.0.0.1:3001",
  storefront = "http://127.0.0.1:3000";
const credentials = JSON.parse(readFileSync(".local/accounts.json"));
const { token } = await (
  await fetch(api + "/auth/user/emailpass", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(credentials.admin),
  })
).json();
async function admin(path, body, method) {
  const r = await fetch(api + "/admin" + path, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return r;
}
async function current() {
  const r = await admin("/storefront-content");
  assert.equal(r.status, 200);
  return r.json();
}
async function write(values, operation = "save") {
  return admin("/storefront-content", {
    ...values,
    _operation: operation,
    _revision: (await current()).revision,
  });
}
const original = await current();
const { stores } = await (await admin("/stores")).json();
const channel = stores[0].default_sales_channel_id;
assert.ok(channel);
const browser = await launchBrowser();
const fixtures = [];
try {
  for (const [status, linked] of [
    ["published", true],
    ["draft", true],
    ["published", false],
  ]) {
    const r = await admin("/products", {
      title: "Merchandising fixture",
      handle: "merch-" + randomUUID(),
      status,
      sales_channels: linked ? [{ id: channel }] : [],
      options: [{ title: "Option", values: ["Test"] }],
      variants: [
        {
          title: "Test",
          manage_inventory: false,
          options: { Option: "Test" },
          prices: [{ currency_code: "sar", amount: 25 }],
        },
      ],
    });
    assert.equal(r.status, 200);
    fixtures.push((await r.json()).product);
  }
  const [product, draft, unlinked] = fixtures;
  for (const handle of [draft.handle, unlinked.handle, "does-not-exist-test"]) {
    const config = {
      ...original.draft,
      slide_count: "1",
      slide_1_product: handle,
    };
    assert.equal((await write(config)).status, 200);
    assert.equal((await write(config, "publish")).status, 400);
    assert.deepEqual((await current()).published, original.published);
  }
  assert.equal(
    (await write({ ...original.draft, slide_1_product: "https://bad.example" }))
      .status,
    400,
  );
  assert.equal(
    (await write({ ...original.draft, footer_links_1: "shop,../../private" }))
      .status,
    400,
  );
  assert.equal(
    (await write({ ...original.draft, home_sections: "showcase,unknown" }))
      .status,
    400,
  );
  for (const locale of ["en", "ar"]) {
    assert.equal(
      (await write({ ...original.draft, slide_count: "1" })).status,
      200,
    );
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    await ctx.addCookies([
      {
        name: "bubbles-merchant",
        value: token,
        url: dashboard,
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
    const page = await ctx.newPage();
    await page.goto(`${dashboard}/${locale}/content`);
    await page
      .locator("[name=slide_1_product]")
      .evaluate((el) => (el.closest("details").open = true));
    await page.locator("[name=slide_1_product]").fill(product.handle);
    await page.locator("[name=featured_handles]").fill(product.handle);
    await page
      .locator("[name=home_sections]")
      .fill("products,why,help,showcase");
    await page.locator("[name=footer_links_1]").fill("contact,account");
    await page.locator("[name=footer_links_2]").fill("");
    await page.locator("[name=footer_links_3]").fill("shop");
    await page
      .locator(`[name=why_title_${locale}]`)
      .fill(locale === "ar" ? "لماذا علامتنا التجريبية" : "Why our test brand");
    await page
      .locator(`[name=help_title_${locale}]`)
      .fill(locale === "ar" ? "قسم استخدام مخصص" : "Custom lifestyle section");
    await page
      .locator(`[name=footer_note_${locale}]`)
      .fill(locale === "ar" ? "ملاحظة تذييل مخصصة" : "Custom footer note");
    await page.locator("[name=why_image]").fill("/bubbles/icon.png");
    await page.locator("[name=help_image]").fill("/bubbles/icon.png");
    await page.locator("[name=_operation][value=publish]").click();
    await expect(page.locator("form [role=status]")).toContainText(
      locale === "ar" ? "نُشر" : "Content published",
    );
    await page.goto(`${storefront}/${locale}`);
    await expect(page.locator(".f-showcase-link")).toHaveAttribute(
      "href",
      `/${locale}/products/${product.handle}`,
    );
    await expect(page.locator(".f-products .f-product")).toHaveCount(1);
    await expect(
      page
        .locator(".f-products a")
        .filter({ hasText: "Merchandising fixture" }),
    ).toHaveAttribute("href", `/${locale}/products/${product.handle}`);
    await expect(page.locator(".f-why h2")).toHaveText(
      locale === "ar" ? "لماذا علامتنا التجريبية" : "Why our test brand",
    );
    await expect(page.locator(".f-help h2")).toHaveText(
      locale === "ar" ? "قسم استخدام مخصص" : "Custom lifestyle section",
    );
    await expect(page.locator(".f-why-image img")).toHaveAttribute(
      "src",
      "/bubbles/icon.png",
    );
    await expect(page.locator(".f-popular")).toHaveCount(0);
    await expect(page.locator(".f-journal")).toHaveCount(0);
    await expect(page.locator(".f-footer-links > ul")).toHaveCount(2);
    await expect(
      page.locator(".f-footer-links > ul").first().locator("a").first(),
    ).toHaveAttribute("href", `/${locale}/contact`);
    await expect(page.locator(".f-footer-bottom")).toContainText(
      locale === "ar" ? "ملاحظة تذييل مخصصة" : "Custom footer note",
    );
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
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
    await ctx.close();
    console.log(
      `PASS merchandising ${locale}: exact showcase/featured targets, editable sections/images/footer, section hiding, mobile and axe.`,
    );
  }
  assert.equal(
    (await admin(`/products/${product.id}`, { status: "draft" })).status,
    200,
  );
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(storefront + "/en");
  await expect(page.locator(".f-showcase-link")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await expect(page.locator(".f-showcase-link")).not.toHaveAttribute(
    "href",
    /.+/,
  );
  await expect(page.locator(".f-products .f-product")).toHaveCount(0);
  await ctx.close();
  console.log(
    "PASS merchandising: unpublished/missing/wrong-channel targets cannot publish; draft targets allowed; withdrawn targets disable links without substituting unrelated products.",
  );
} finally {
  assert.equal((await write(original.published, "publish")).status, 200);
  assert.equal((await write(original.draft)).status, 200);
  for (const p of fixtures)
    assert.equal(
      (await admin(`/products/${p.id}`, undefined, "DELETE")).status,
      200,
    );
  await browser.close();
}
