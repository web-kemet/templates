import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const api = "http://127.0.0.1:9000",
  base = "http://127.0.0.1:3001",
  shop = "http://127.0.0.1:3000";
const accounts = JSON.parse(readFileSync(".local/accounts.json", "utf8"));
const { token } = await fetch(`${api}/auth/user/emailpass`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(accounts.admin),
}).then((r) => r.json());
assert.ok(token);
async function request(path, body, method) {
  const r = await fetch(`${api}/admin${path}`, {
    method: method || (body === undefined ? "GET" : "POST"),
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  assert.equal(r.status, 200, `test fixture request ${path}`);
  return r.json();
}
const handles = [],
  reservations = [];
const browser = await launchBrowser();
async function get(id) {
  return (
    await request(
      `/products/${id}?fields=*variants.inventory_items,*variants.inventory_items.inventory.location_levels,*variants.prices`,
    )
  ).product;
}
async function openVariant(page, id) {
  const card = page.locator(`.m-variant[data-variant="${id}"]`);
  if (!(await card.getAttribute("open"))) {
    if ((await card.getAttribute("open")) === null)
      await card.locator(":scope > summary").click();
  }
  return card;
}
async function submit(page, form, query) {
  await form.getByRole("button").click();
  await page.waitForURL((url) => url.search.includes(query));
  await page.waitForLoadState("networkidle");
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
    await page.goto(`${base}/${locale}/login`);
    await page.locator("[name=email]").fill(accounts.admin.email);
    await page.locator("[name=password]").fill(accounts.admin.password);
    await page.locator("form button").click();
    await page.waitForURL(`${base}/${locale}`);
    await page.goto(`${base}/${locale}/products/new`);
    const handle = `variants-check-${randomUUID()}`;
    handles.push(handle);
    const sku = `TEST_${randomUUID().replaceAll("-", "")}`;
    const create = page.locator(".m-product-form");
    for (const [name, value] of Object.entries({
      title_ar: "اختبار خيارات ومخزون",
      title_en: "Variant stock test",
      handle,
      sku,
      price: "19.95",
    }))
      await create.locator(`[name=${name}]`).fill(value);
    await submit(page, create, "saved=created");
    const id = new URL(page.url()).pathname.split("/").pop();
    let product = await get(id);
    const original = product.variants[0].id;
    // Add test-only currency fixtures, then verify the editor preserves every currency.
    await request(`/products/${id}/variants/${original}`, {
      prices: [
        { currency_code: "sar", amount: 19.95 },
        { currency_code: "try", amount: 200 },
        { currency_code: "usd", amount: 7 },
      ],
    });
    await page.reload();
    let card = await openVariant(page, original);
    let edit = card.locator(".m-variant-edit");
    product = await get(id);
    const prices = product.variants[0].prices;
    await edit.locator("[name=title]").fill("Original bar");
    await edit.locator("[name=sku]").fill(`${sku}_EDIT`);
    await edit
      .locator(
        `[name=price_${prices.find((p) => p.currency_code === "sar").id}]`,
      )
      .fill("29.50");
    await edit
      .locator(
        `[name=price_${prices.find((p) => p.currency_code === "usd").id}]`,
      )
      .fill("8");
    await edit.locator("[name=confirm]").check();
    await submit(page, edit, "saved=variant");
    product = await get(id);
    assert.deepEqual(
      Object.fromEntries(
        product.variants[0].prices.map((p) => [p.currency_code, p.amount]),
      ),
      { sar: 29.5, try: 200, usd: 8 },
    );
    const oldPricePage = await context.newPage();
    await oldPricePage.goto(`${base}/${locale}/products/${id}`);
    const oldPriceCard = await openVariant(oldPricePage, original);
    const oldPriceForm = oldPriceCard.locator(".m-variant-edit");
    const sarId = product.variants[0].prices.find(
      (p) => p.currency_code === "sar",
    ).id;
    card = await openVariant(page, original);
    edit = card.locator(".m-variant-edit");
    await edit.locator(`[name=price_${sarId}]`).fill("31");
    await edit.locator("[name=confirm]").check();
    await submit(page, edit, "saved=variant");
    await oldPriceForm.locator(`[name=price_${sarId}]`).fill("20");
    await oldPriceForm.locator("[name=confirm]").check();
    await submit(oldPricePage, oldPriceForm, "error=variant");
    assert.equal(
      (await get(id)).variants[0].prices.find((p) => p.currency_code === "sar")
        .amount,
      31,
    );
    await oldPricePage.close();
    card = await openVariant(page, original);
    let stock = card.locator(".m-stock-form").first();
    await stock.locator("[name=quantity]").fill("10");
    await stock.locator("[name=confirm]").check();
    await submit(page, stock, "saved=stock");
    product = await get(id);
    const inventory = product.variants[0].inventory_items[0].inventory_item_id;
    const location =
      product.variants[0].inventory_items[0].inventory.location_levels[0]
        .location_id;
    assert.equal(
      product.variants[0].inventory_items[0].inventory.location_levels[0]
        .stocked_quantity,
      10,
    );
    // A stale form must not overwrite a newer count.
    const stale = await context.newPage();
    await stale.goto(`${base}/${locale}/products/${id}`);
    let staleCard = await openVariant(stale, original);
    const staleStock = staleCard.locator(".m-stock-form").first();
    card = await openVariant(page, original);
    stock = card.locator(".m-stock-form").first();
    await stock.locator("[name=quantity]").fill("12");
    await stock.locator("[name=confirm]").check();
    await submit(page, stock, "saved=stock");
    await staleStock.locator("[name=quantity]").fill("4");
    await staleStock.locator("[name=confirm]").check();
    await submit(stale, staleStock, "error=stock");
    assert.equal(
      (await get(id)).variants[0].inventory_items[0].inventory
        .location_levels[0].stocked_quantity,
      12,
    );
    await stale.close();
    // A real development reservation proves both display and server-side floor validation.
    const { reservation } = await request("/reservations", {
      inventory_item_id: inventory,
      location_id: location,
      quantity: 3,
      description: "Automated variant test only",
    });
    reservations.push(reservation.id);
    await page.reload();
    card = await openVariant(page, original);
    stock = card.locator(".m-stock-form").first();
    await stock.locator("[name=quantity]").evaluate((el) => (el.min = "0"));
    await stock.locator("[name=quantity]").fill("2");
    await stock.locator("[name=confirm]").check();
    await submit(page, stock, "error=stock");
    assert.equal(
      (await get(id)).variants[0].inventory_items[0].inventory
        .location_levels[0].stocked_quantity,
      12,
    );
    await request(`/reservations/${reservation.id}`, undefined, "DELETE");
    reservations.splice(reservations.indexOf(reservation.id), 1);
    // Add an option value, then a distinct, initially unstocked variant.
    await page.reload();
    const optionForm = page
      .locator(".m-variant-create-grid section")
      .first()
      .locator("form");
    await optionForm.locator("[name=value]").fill("200 g");
    await submit(page, optionForm, "saved=option");
    product = await get(id);
    const option = product.options[0];
    assert.ok(option.values.some((v) => v.value === "200 g"));
    let newForm = page
      .locator(".m-variant-create-grid section")
      .last()
      .locator("form");
    const newSku = `SIZE_${randomUUID().replaceAll("-", "")}`;
    for (const [name, value] of Object.entries({
      title: "200 g",
      sku: newSku,
      price: "40",
    }))
      await newForm.locator(`[name=${name}]`).fill(value);
    await newForm.locator("select").selectOption("200 g");
    await submit(page, newForm, "saved=variant");
    product = await get(id);
    assert.equal(product.variants.length, 2);
    const added = product.variants.find((v) => v.sku === newSku).id;
    // Duplicate option combinations are blocked even with a different SKU.
    newForm = page
      .locator(".m-variant-create-grid section")
      .last()
      .locator("form");
    for (const [name, value] of Object.entries({
      title: "Duplicate",
      sku: `DUP_${randomUUID().replaceAll("-", "")}`,
      price: "50",
    }))
      await newForm.locator(`[name=${name}]`).fill(value);
    await newForm.locator("select").selectOption("200 g");
    await submit(page, newForm, "error=variant");
    assert.equal((await get(id)).variants.length, 2);
    // Remove the old variant only after unreserved, confirmed draft removal.
    card = await openVariant(page, original);
    await card.locator(".m-variant-remove summary").click();
    const remove = card.locator(".m-variant-remove form");
    await remove.locator("[name=confirm_sku]").fill(`${sku}_EDIT`);
    await submit(page, remove, "saved=variant");
    product = await get(id);
    assert.equal(product.variants.length, 1);
    assert.equal(product.variants[0].id, added);
    assert.equal(
      await page.locator(".m-variant-remove").count(),
      0,
      "no last-variant delete control",
    );
    card = await openVariant(page, added);
    stock = card.locator(".m-stock-form").first();
    await stock.locator("[name=quantity]").fill("8");
    await stock.locator("[name=confirm]").check();
    await submit(page, stock, "saved=stock");
    card = await openVariant(page, added);
    for (const width of [320, 390, 768, 820, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `variant overflow ${locale}/${width}`,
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
    await page.locator("h1").click();
    await page.screenshot({
      path: `.local/ui-checks/variants-${locale}.png`,
      fullPage: true,
    });
    const publication = page.locator(".m-lifecycle form").first();
    await publication.locator("[name=confirm]").check();
    await submit(page, publication, "saved=status");
    assert.equal(await page.locator(".m-variant-create-grid").count(), 0);
    const storefront = await context.newPage();
    await storefront.goto(`${shop}/${locale}/products/${handle}`, {
      waitUntil: "networkidle",
    });
    await expect(storefront.locator(".f-product-options button")).toBeEnabled();
    await expect(
      storefront.locator(".f-selection-summary strong"),
    ).toContainText(/40|٤٠/);
    await storefront.locator("[name=quantity]").fill("2");
    await storefront.locator(".f-product-options button").click();
    await storefront.waitForURL(
      (u) =>
        u.pathname === `/${locale}/cart` &&
        u.searchParams.get("saved") === "add",
    );
    await expect(storefront.locator(".f-quantity>span")).toHaveText("2");
    await expect(storefront.locator("tbody tr small")).toHaveText("200 g");
    assert.ok(
      !/NaN|undefined/.test(await storefront.locator("main").innerText()),
    );
    const increase = storefront.locator(".f-quantity form").last();
    await increase
      .locator("[name=quantity]")
      .evaluate((input) => (input.value = "9"));
    await increase.getByRole("button").click();
    await storefront.waitForURL("**/cart?error=quantity");
    await expect(storefront.locator(".f-quantity>span")).toHaveText("2");
    assert.deepEqual(errors, []);
    await context.close();
    console.log(
      `PASS variants ${locale}: all-currency price preservation, option value/create/duplicate/delete guards, per-location stock, stale stock rejected, reservation floor, six widths/axe, publish → purchasable variant → live cart, no hydration errors.`,
    );
  }
} finally {
  await browser.close();
  for (const id of reservations)
    await request(`/reservations/${id}`, undefined, "DELETE");
  for (const handle of handles) {
    const result = await request(
      `/products?handle=${encodeURIComponent(handle)}`,
    );
    for (const p of result.products || [])
      if (p.handle === handle && handle.startsWith("variants-check-"))
        await request(`/products/${p.id}`, undefined, "DELETE");
  }
}
