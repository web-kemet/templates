import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const api = "http://127.0.0.1:9000",
  base = "http://127.0.0.1:3001";
const accounts = JSON.parse(readFileSync(".local/accounts.json"));
const { token } = await fetch(`${api}/auth/user/emailpass`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(accounts.admin),
}).then((r) => r.json());
assert.ok(token);
let key;
const ids = [];
async function request(path, body, store = false, method) {
  const r = await fetch(`${api}/${store ? "store" : "admin"}${path}`, {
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
const product = (
  await request("/products?limit=1&fields=*variants", undefined, true)
).products[0];
async function cart(code) {
  let { cart } = await request("/carts", { region_id: region.id }, true);
  ({ cart } = await request(
    `/carts/${cart.id}/line-items`,
    { variant_id: product.variants[0].id, quantity: 2 },
    true,
  ));
  if (code)
    ({ cart } = await request(
      `/carts/${cart.id}`,
      { promo_codes: [code] },
      true,
    ));
  return cart;
}
const browser = await launchBrowser();
async function save(page, form, name, expected = "saved=offer") {
  const response = page.waitForResponse(
    (r) => r.request().method() === "POST" && r.url().includes("/discounts"),
  );
  await form.getByRole("button", { name, exact: true }).click();
  await response;
  await page.waitForURL((u) => u.search.includes(expected));
  await page.reload();
}
async function card(page, id) {
  const el = page.locator(`[data-offer="${id}"]`);
  if ((await el.getAttribute("open")) === null)
    await el.locator("summary").click();
  return el;
}
try {
  const anon = await browser.newPage();
  await anon.goto(`${base}/en/discounts`);
  assert.equal(new URL(anon.url()).pathname,"/en/login");
  await anon.close();
  for (const locale of ["en", "ar"]) {
    const ar = locale === "ar";
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.goto(`${base}/${locale}/login`);
    await page.locator("[name=email]").fill(accounts.admin.email);
    await page.locator("[name=password]").fill(accounts.admin.password);
    await page.locator("form button").click();
    await page.waitForURL(`${base}/${locale}`);
    await page.goto(`${base}/${locale}/discounts`);
    for (const mode of ["code", "automatic"]) {
      const code = `CHECK_${randomUUID().replaceAll("-", "").slice(0, 20).toUpperCase()}`;
      let form = page.locator("#offer-create");
      await form.locator("[name=code]").fill(code);
      await form.locator("[name=percentage]").fill("12.5");
      await form.locator("[name=mode]").selectOption(mode);
      await form.locator("[name=confirm]").check();
      await save(page, form, ar ? "إنشاء مسودة" : "Create draft");
      let offer = (await request(`/promotions?code=${code}`)).promotions.find(
        (p) => p.code === code,
      );
      assert.ok(offer);
      ids.push(offer.id);
      assert.equal(offer.status, "draft");
      assert.equal((await cart()).discount_total, 0);
      let el = await card(page, offer.id);
      form = el.locator("form").first();
      await form.locator("[name=percentage]").fill("15");
      await form.locator("[name=confirm]").check();
      await save(page, form, ar ? "حفظ العرض" : "Save offer");
      offer = (await request(`/promotions/${offer.id}`)).promotion;
      assert.equal(offer.application_method.value, 15);
      const stale = await ctx.newPage();
      await stale.goto(`${base}/${locale}/discounts`);
      let old = await card(stale, offer.id);
      await old.locator("form").first().locator("[name=percentage]").fill("8");
      await old.locator("form").first().locator("[name=confirm]").check();
      el = await card(page, offer.id);
      form = el.locator("form").last();
      await form.locator("[name=confirm_code]").fill("WRONG");
      await form.locator("[name=confirm]").check();
      await save(
        page,
        form,
        ar ? "تفعيل العرض" : "Activate offer",
        "error=offer",
      );
      assert.equal(
        (await request(`/promotions/${offer.id}`)).promotion.status,
        "draft",
      );
      el = await card(page, offer.id);
      form = el.locator("form").last();
      await form.locator("[name=confirm_code]").fill(code);
      await form.locator("[name=confirm]").check();
      await save(page, form, ar ? "تفعيل العرض" : "Activate offer");
      await save(
        stale,
        old.locator("form").first(),
        ar ? "حفظ العرض" : "Save offer",
        "error=offer",
      );
      await stale.close();
      const discounted = await cart(mode === "code" ? code : undefined);
      assert.ok(discounted.discount_total > 0, "real discount");
      assert.ok(
        Math.abs(
          discounted.discount_subtotal - discounted.item_subtotal * 0.15,
        ) < 0.02,
        "15 percent item subtotal",
      );
      el = await card(page, offer.id);
      await expect(el.locator("[name=percentage]")).toBeDisabled();
      for (const width of [320, 390, 768, 820, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          `offer overflow ${locale}/${width}`,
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
      form = el.locator("form").last();
      await form.locator("[name=confirm_code]").fill(code);
      await form.locator("[name=confirm]").check();
      await save(page, form, ar ? "تعطيل العرض" : "Deactivate offer");
      assert.equal(
        (await request(`/promotions/${offer.id}`)).promotion.status,
        "inactive",
      );
      assert.equal((await cart()).discount_total, 0);
    }
    await page.locator("h1").click();
    await page.screenshot({
      path: `.local/ui-checks/offers-${locale}.png`,
      fullPage: true,
    });
    await ctx.close();
    console.log(
      `PASS offers ${locale}: guarded route, manual+automatic draft/edit, typed activation/deactivation, stale form rejected, exact 15% live cart discount, inactive fresh cart no discount, six widths/axe.`,
    );
  }
} finally {
  await browser.close();
  for (const id of ids)
    await request(`/promotions/${id}`, undefined, false, "DELETE");
}
