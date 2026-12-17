import { storefrontCartCookieName } from "./storefront-cart-cookie.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const api = "http://127.0.0.1:9000",
  dashboard = "http://127.0.0.1:3001",
  shop = "http://127.0.0.1:3000";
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
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.equal(r.status, 200, path);
  return r.json();
}
const original = await admin("/commerce-settings");
const initialShipping = await admin("/shipping-setup");
const country = original.countries.find(
  (c) =>
    c.code === "ca" &&
    !c.region_id &&
    !original.tax_regions.some((r) => r.country_code === "ca"),
);
assert.ok(country, "CA must be unassigned for isolated acceptance fixture");
const { api_keys } = await admin("/api-keys?type=publishable");
const key = api_keys.find((k) => k.title === "bubbles development").token;
async function store(path, body) {
  const r = await fetch(api + "/store" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "x-publishable-api-key": key,
      "content-type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.equal(r.status, 200, path + ": " + r.status);
  return r.json();
}
const browser = await launchBrowser();
const products = [];
let market, profile, set, rate, taxRegion;
const suffix = randomUUID().slice(0, 8),
  names = {
    market: "Euro acceptance " + suffix,
    profile: "Acceptance profile " + suffix,
    set: "Acceptance set " + suffix,
    zone: "Acceptance Canada " + suffix,
    rate: "Acceptance rate " + suffix,
  };
async function submit(page, form, query) {
  const path = new URL(page.url()).pathname;
  const response = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" && new URL(r.url()).pathname === path,
  );
  response.catch(() => {});
  await form.locator("button[type=submit]").click();
  await (await response).finished();
  await page.waitForURL((u) => u.search.includes(query));
  await page.waitForLoadState("networkidle");
}
async function open(form) {
  await form.evaluate((el) => {
    let p = el.parentElement;
    while (p) {
      if (p.tagName === "DETAILS") p.open = true;
      p = p.parentElement;
    }
  });
}
async function check(page) {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(
        () =>
          page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        { message: "overflow " + page.url() + " " + width },
      )
      .toBe(true);
  }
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
try {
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
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(dashboard + "/en/commerce");
  await check(page);
  let form = page.getByTestId("create-market-form");
  await open(form);
  for (const [k, v] of Object.entries({ name: names.market, countries: "ca" }))
    await form.locator(`[name=${k}]`).fill(v);
  await form.locator("[name=currency_code]").selectOption("eur");
  await form.locator("[name=automatic_taxes]").check();
  await form.locator("[name=confirm]").check();
  await submit(page, form, "notice=saved");
  market = (await admin("/commerce-settings")).regions.find(
    (r) => r.name === names.market,
  );
  assert.ok(market);
  form = page.getByTestId("market-form");
  await form.locator("[name=region_id]").selectOption(market.id);
  await form.locator("[name=confirm]").check();
  await submit(page, form, "notice=saved");
  assert.deepEqual(await store("/commerce-settings"), {
    region_id: market.id,
    currency_code: "eur",
  });
  // Explicitly opt the test country into a 15% default tax, using dashboard only.
  form = page.getByTestId("country-tax-form");
  for (const [k, v] of Object.entries({
    name: "Acceptance VAT",
    code: "ACCEPTANCE-VAT",
    rate: "15",
  }))
    await form.locator(`[name=${k}]`).fill(v);
  await form.locator("[name=country_code]").selectOption("ca");
  await form.locator("[name=tax_confirm]").check();
  await form.locator("[name=confirm]").check();
  await submit(page, form, "notice=saved");
  taxRegion = (await admin("/commerce-settings")).tax_regions.find(
    (r) => r.country_code === "ca",
  );
  assert.ok(taxRegion);
  await page.goto(dashboard + "/en/shipping");
  await check(page);
  form = page.getByTestId("profile-form");
  await open(form);
  await form.locator("[name=name]").fill(names.profile);
  await form.locator("[name=confirm]").check();
  await submit(page, form, "notice=saved");
  profile = (await admin("/shipping-setup")).profiles.find(
    (p) => p.name === names.profile,
  );
  assert.ok(profile);
  form = page.getByTestId("set-form");
  await open(form);
  const location = initialShipping.locations.find(
    (l) =>
      l.sales_channels.some((c) => c.id === initialShipping.channel_id) &&
      l.fulfillment_providers.some((p) => p.id === "manual_manual"),
  );
  await form.locator("[name=name]").fill(names.set);
  await form.locator("[name=location_id]").selectOption(location.id);
  await form.locator("[name=confirm]").check();
  await submit(page, form, "notice=saved");
  set = (await admin("/shipping-setup")).locations
    .flatMap((l) => l.fulfillment_sets)
    .find((s) => s.name === names.set);
  assert.ok(set);
  form = page.getByTestId("zone-form");
  await open(form);
  await form.locator("[name=name]").fill(names.zone);
  await form.locator("[name=countries]").fill("ca");
  await form.locator("[name=set_id]").selectOption(set.id);
  await form.locator("[name=confirm]").check();
  await submit(page, form, "notice=saved");
  let state = await admin("/shipping-setup");
  let zone = state.locations
    .flatMap((l) => l.fulfillment_sets)
    .flatMap((s) => s.service_zones)
    .find((z) => z.name === names.zone);
  assert.ok(zone);
  form = page
    .getByTestId("zone-edit-form")
    .filter({ has: page.locator(`[name=zone_id][value="${zone.id}"]`) });
  await open(form);
  await form.locator("[name=countries]").fill("ca,gb");
  await form.locator("[name=confirm]").check();
  await submit(page, form, "notice=saved");
  state = await admin("/shipping-setup");
  zone = state.locations
    .flatMap((l) => l.fulfillment_sets)
    .flatMap((s) => s.service_zones)
    .find((z) => z.id === zone.id);
  assert.deepEqual(zone.geo_zones.map((g) => g.country_code).sort(), [
    "ca",
    "gb",
  ]);
  form = page.getByTestId("rate-form");
  await open(form);
  await form.locator("[name=name]").fill(names.rate);
  await form.locator("[name=zone_id]").selectOption(zone.id);
  await form.locator("[name=profile_id]").selectOption(profile.id);
  await form.locator("[name=price_eur]").fill("5");
  await form.locator("[name=confirm]").check();
  await submit(page, form, "notice=saved");
  rate = (await admin("/shipping-setup")).options.find(
    (o) => o.name === names.rate,
  );
  assert.ok(rate);
  for (const locale of ["en", "ar"]) {
    await page.goto(`${dashboard}/${locale}/products/new`);
    await expect(page.locator(".m-product-form")).toContainText("EUR");
    const handle = "acceptance-" + randomUUID();
    form = page.locator(".m-product-form");
    for (const [k, v] of Object.entries({
      title_ar: "اختبار جاهزية المنتج",
      title_en: "Product readiness acceptance",
      description_ar: "وصف اختبار إعداد المنتج",
      description_en: "Acceptance fixture description",
      handle,
      sku: "ACCEPT_" + randomUUID().replaceAll("-", ""),
      price: "100",
    }))
      await form.locator(`[name=${k}]`).fill(v);
    await submit(page, form, "saved=created");
    const id = new URL(page.url()).pathname.split("/").pop();
    products.push(id);
    let product = (await admin(`/products/${id}?fields=*variants.prices`))
      .product;
    assert.equal(product.variants[0].prices[0].currency_code, "eur");
    const beforeStock = await admin(`/products/${id}/commerce-setup`);
    assert.equal(
      beforeStock.checks.find((c) => c.code === "purchasable_variant").pass,
      false,
    );
    await page
      .locator(`[data-variant="${product.variants[0].id}"] > summary`)
      .click();
    form = page.locator(".m-stock-form").first();
    await form.locator("[name=quantity]").fill("10");
    await form.locator("[name=confirm]").check();
    await submit(page, form, "saved=stock");
    await page
      .locator(`[data-variant="${product.variants[0].id}"] > summary`)
      .click();
    form = page.locator(".m-variant-edit").first();
    await form.locator("[name=add_currency_price]").check();
    await form.locator("[name=new_currency]").selectOption("usd");
    await form.locator("[name=new_currency_price]").fill("25");
    await form.locator("[name=confirm]").check();
    await submit(page, form, "saved=variant");
    const repriced = (await admin(`/products/${id}?fields=*variants.prices`))
      .product;
    assert.deepEqual(
      Object.fromEntries(
        repriced.variants[0].prices.map((p) => [p.currency_code, p.amount]),
      ),
      { eur: 100, usd: 25 },
    );
    // Product imagery is an existing merchant control; no generated facts or imagery.
    form = page.locator("#media > form");
    await form
      .locator("[name=file]")
      .setInputFiles("assets/bubbles-products/bubbles-honey.jpeg");
    await submit(page, form, "saved=media");
    form = page
      .locator("form")
      .filter({ has: page.locator("select[name=profile_id]") });
    await form.locator("[name=profile_id]").selectOption(profile.id);
    await form.locator("[name=confirm]").check();
    await submit(page, form, "setup=saved");
    form = page.locator(".m-lifecycle form").first();
    await form.locator("[name=confirm]").check();
    await submit(page, form, "saved=status");
    const readiness = await admin(`/products/${id}/commerce-setup`);
    assert.equal(readiness.setup_ready, true, JSON.stringify(readiness));
    await check(page);
    const customer = await browser.newContext({ reducedMotion: "reduce" });
    const shopping = await customer.newPage();
    await shopping.goto(`${shop}/${locale}/products/${handle}`);
    await expect(shopping.locator("main")).toContainText(
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency: "EUR",
      }).format(100),
    );
    const add = shopping
      .locator("form")
      .filter({ has: shopping.locator("[name=variant]") })
      .first();
    // Use the storefront product's real add-to-cart control.
    await add.locator("button[type=submit]").click();
    await shopping.waitForLoadState("networkidle");
    await shopping.goto(`${shop}/${locale}/checkout`);
    const cartCookie = (await customer.cookies()).find(
      (c) => c.name === storefrontCartCookieName,
    );
    assert.ok(cartCookie);
    const cartId = cartCookie.value;
    form = shopping.locator(".f-address");
    for (const [k, v] of Object.entries({
      first_name: "Acceptance",
      last_name: "Fixture",
      email: credentials.customer.email,
      address_1: "12 Test Street",
      city: "Toronto",
      postal_code: "M5V 2T6",
      phone: "+14165550123",
    }))
      await form.locator(`[name=${k}]`).fill(v);
    await form.locator("[name=country_code]").selectOption("ca");
    const send = async (f) => {
      const response = shopping.waitForResponse(
        (r) =>
          r.request().method() === "POST" &&
          new URL(r.url()).pathname.endsWith("/checkout"),
      );
      await f.locator("button[type=submit]").click();
      await (await response).finished();
      await expect(f).toHaveAttribute("aria-busy", "false");
    };
    await send(form);
    await expect(form.locator("[role=status]")).toBeVisible();
    form = shopping.locator(".f-delivery-form");
    await form.locator(`[value="${rate.id}"]`).check();
    await send(form);
    const cart = (await store(`/carts/${cartId}`)).cart;
    assert.equal(cart.currency_code, "eur");
    assert.equal(cart.shipping_subtotal, 5);
    assert.equal(cart.item_subtotal, 100);
    assert.ok(Math.abs(cart.tax_total - 15.75) < 0.001, JSON.stringify(cart));
    assert.ok(Math.abs(cart.total - 120.75) < 0.001);
    await check(shopping);
    await customer.close();
    if (locale === "en") {
      const mode = async (inclusive, automatic) => {
        await page.goto(dashboard + "/en/commerce");
        const f = page.getByTestId("tax-mode-form").filter({
          has: page.locator(`[name=region_id][value="${market.id}"]`),
        });
        await open(f);
        await f.locator("[name=is_tax_inclusive]").setChecked(inclusive);
        await f.locator("[name=automatic_taxes]").setChecked(automatic);
        await f.locator("[name=confirm]").check();
        await submit(page, f, "notice=saved");
        const currencyForm = page
          .getByTestId("currency-tax-form")
          .filter({ has: page.locator('[name=currency_code][value="eur"]') });
        await open(currencyForm);
        await currencyForm
          .locator("[name=is_tax_inclusive]")
          .setChecked(inclusive);
        await currencyForm.locator("[name=confirm]").check();
        await submit(page, currencyForm, "notice=saved");
      };
      const pricedCart = async () => {
        let { cart: c } = await store("/carts", { region_id: market.id });
        await store(`/carts/${c.id}/line-items`, {
          variant_id: product.variants[0].id,
          quantity: 1,
        });
        await store(`/carts/${c.id}`, {
          email: credentials.customer.email,
          shipping_address: {
            first_name: "Acceptance",
            last_name: "Fixture",
            address_1: "12 Test Street",
            city: "Toronto",
            postal_code: "M5V 2T6",
            country_code: "ca",
            phone: "+14165550123",
          },
        });
        return (
          await store(`/carts/${c.id}/shipping-methods`, { option_id: rate.id })
        ).cart;
      };
      await mode(true, true);
      let calculated = await pricedCart();
      assert.equal(calculated.total, 105);
      assert.ok(
        Math.abs(calculated.tax_total - (105 * 15) / 115) < 0.001,
        JSON.stringify({ tax: calculated.tax_total, total: calculated.total }),
      );
      await mode(false, false);
      calculated = await pricedCart();
      assert.equal(calculated.tax_total, 0);
      assert.equal(calculated.total, 105);
      await mode(false, true);
    }

    for (const route of ["shipping", "commerce"]) {
      await page.goto(`${dashboard}/${locale}/${route}`);
      await check(page);
    }
  }
  assert.deepEqual(errors, []);
  await page.screenshot({
    path: ".local/milestone-three-commerce.png",
    fullPage: true,
  });
  const nojs = await browser.newContext({ javaScriptEnabled: false });
  await nojs.addCookies([
    {
      name: "bubbles-merchant",
      value: token,
      url: dashboard,
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
  const staticPage = await nojs.newPage();
  await staticPage.goto(dashboard + "/ar/shipping");
  let staticForm = staticPage.getByTestId("profile-form");
  await open(staticForm);
  const staticName = "No-JS profile " + suffix;
  await staticForm.locator("[name=name]").fill(staticName);
  await staticForm.locator("[name=confirm]").check();
  await Promise.all([
    staticPage.waitForURL((u) => u.search.includes("notice=saved")),
    staticForm.locator("button[type=submit]").click(),
  ]);
  const staticProfile = (await admin("/shipping-setup")).profiles.find(
    (p) => p.name === staticName,
  );
  assert.ok(staticProfile);
  await admin(`/shipping-profiles/${staticProfile.id}`, undefined, "DELETE");
  await staticPage.goto(dashboard + "/en/commerce");
  await expect(staticPage.locator("h1")).toBeVisible();
  await nojs.close();
  await ctx.close();
  console.log(
    "Milestone 3 acceptance passed: bilingual/320–1440px/axe, dashboard market+tax+profile+set+zone+rate, draft→priced→stocked→imaged→profiled→published, EUR storefront/cart, country shipping, exclusive/inclusive 15% tax and tax-off totals, added-currency price preservation, no-JavaScript profile save. No payment/order completion.",
  );
} catch (error) {
  console.error("Primary acceptance failure:", error);
  throw error;
} finally {
  await admin(`/stores/${original.store_id}`, {
    default_region_id: original.default_region_id,
    supported_currencies: original.supported_currencies,
  });
  for (const id of products)
    await admin(`/products/${id}`, undefined, "DELETE");
  if (rate) await admin(`/shipping-options/${rate.id}`, undefined, "DELETE");
  if (set) await admin(`/fulfillment-sets/${set.id}`, undefined, "DELETE");
  if (profile)
    await admin(`/shipping-profiles/${profile.id}`, undefined, "DELETE");
  const currencyPreference = (
    await admin("/commerce-settings")
  ).currency_preferences.find((p) => p.currency_code === "eur");
  if (currencyPreference) {
    const originalPreference = original.currency_preferences.find(
      (p) => p.currency_code === "eur",
    );
    if (originalPreference)
      await admin(`/price-preferences/${currencyPreference.id}`, {
        is_tax_inclusive: originalPreference.is_tax_inclusive,
      });
    else
      await admin(
        `/price-preferences/${currencyPreference.id}`,
        undefined,
        "DELETE",
      );
  }
  if (taxRegion)
    await admin(`/tax-regions/${taxRegion.id}`, undefined, "DELETE");
  if (market) await admin(`/regions/${market.id}`, undefined, "DELETE");
  await browser.close();
  assert.deepEqual(
    (await admin("/commerce-settings")).effective,
    original.effective,
  );
}
