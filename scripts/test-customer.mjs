import { storefrontCartCookieName } from "./storefront-cart-cookie.mjs";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync, mkdirSync } from "node:fs";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const base = process.env.CUSTOMER_TEST_BASE_URL || "http://127.0.0.1:3000",
  api = process.env.CUSTOMER_TEST_BACKEND_URL || "http://127.0.0.1:9000";
const key =
  process.env.CUSTOMER_TEST_PUBLISHABLE_KEY ||
  readFileSync("apps/storefront/.env.local", "utf8").match(
    /^MEDUSA_PUBLISHABLE_KEY=(.*)$/m,
  )?.[1];
assert.ok(key, "A real test Store API key is required");
// Do not silently create/modify catalog data or substitute a fictional product.
// Explicit fixture handle wins; otherwise choose a real published unmanaged/in-stock variant.
const catalogResponse = await fetch(`${api}/store/commerce-settings`, {
  headers: { "x-publishable-api-key": key },
});
assert.equal(catalogResponse.status, 200, "Configured test market is required");
const market = await catalogResponse.json();
const productsResponse = await fetch(
  `${api}/store/products?limit=100&region_id=${encodeURIComponent(market.region_id)}&fields=id,handle,*variants.calculated_price,+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder`,
  { headers: { "x-publishable-api-key": key } },
);
assert.equal(productsResponse.status, 200, "Real test catalog is required");
const products = (await productsResponse.json()).products;
const usable = (p) =>
  p.variants?.some(
    (v) =>
      v.calculated_price?.calculated_amount != null &&
      (!v.manage_inventory || v.allow_backorder || v.inventory_quantity > 0),
  );
const product = process.env.CUSTOMER_TEST_PRODUCT_HANDLE
  ? products.find(
      (p) => p.handle === process.env.CUSTOMER_TEST_PRODUCT_HANDLE && usable(p),
    )
  : products.find(usable);
assert.ok(
  product,
  "No eligible real product in test catalog; provision the isolated fixture or supply CUSTOMER_TEST_PRODUCT_HANDLE. Cart assertions are not skipped.",
);
mkdirSync(".local/ui-checks", { recursive: true });
const cleanupAccounts = JSON.parse(
  readFileSync(
    process.env.CUSTOMER_TEST_ACCOUNTS_FILE || ".local/accounts.json",
    "utf8",
  ),
);
assert.ok(
  cleanupAccounts.admin?.email && cleanupAccounts.admin?.password,
  "Private test cleanup credentials are required before creating customers",
);
const created = [];
const browser = await launchBrowser();
async function customerData(context) {
  const token = (await context.cookies()).find(
    (c) => c.name === "bubbles-customer",
  )?.value;
  assert.ok(token, "session cookie exists");
  const res = await fetch(`${api}/store/customers/me`, {
    headers: { "x-publishable-api-key": key, authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const { customer } = await res.json();
  return customer;
}
async function register(page, context, locale) {
  const credentials = {
    email: `customer-check-${randomUUID()}@example.com`,
    password: randomBytes(18).toString("hex"),
  };
  await page.goto(`${base}/${locale}/account?view=register`);
  const form = page.locator(".f-account-auth form");
  await form.locator("[name=first_name]").fill("Development");
  await form.locator("[name=last_name]").fill("Customer");
  await form.locator("[name=email]").fill(credentials.email);
  await form.locator("[name=password]").fill(credentials.password);
  await form.getByRole("button").click();
  await page.waitForURL("**/account?saved=signin*");
  await expect(page.locator("#profile")).toBeVisible();
  const response = await page.reload();
  assert.match(response.headers()["cache-control"] || "", /private|no-store/);
  const customer = await customerData(context);
  created.push(customer.id);
  return { ...credentials, id: customer.id };
}
async function fillAddress(form, label) {
  const countries = await form
    .locator("[name=country_code] option")
    .evaluateAll((options) => options.map((o) => o.value).filter(Boolean));
  assert.ok(countries.length, "Configured address-book country is required");
  await form.locator("[name=country_code]").selectOption(countries[0]);
  for (const [name, value] of Object.entries({
    address_name: label,
    first_name: "Development",
    last_name: "Customer",
    address_1: "Test address, not for delivery",
    city: "Riyadh",
    postal_code: "12345",
  }))
    await form.locator(`[name=${name}]`).fill(value);
}
async function accessibility(page) {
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
    await page.goto(`${base}/${locale}/account`);
    await accessibility(page);
    const signIn = page.locator(".f-account-auth form");
    await signIn
      .locator("[name=email]")
      .fill(`no-account-${randomUUID()}@example.com`);
    await signIn
      .locator("[name=password]")
      .fill("intentionally-wrong-password");
    await signIn.getByRole("button").click();
    await page.waitForURL("**/account?view=login&error=auth");
    await expect(page.locator(".f-account [role=alert]")).toBeVisible();
    assert.equal(
      (await context.cookies()).some((c) => c.name === "bubbles-customer"),
      false,
    );
    await page.goto(
      `${base}/${locale}/products/${encodeURIComponent(product.handle)}`,
    );
    const addedVariant = await page
      .locator(".f-product-options input[name=variant]:checked")
      .inputValue();
    await page.locator(".f-product-options").getByRole("button").click();
    await expect(
      page.locator(".f-product-options .f-add-feedback"),
    ).toContainText(ar ? "أُضيف المنتج إلى سلّتك." : "Item added to your cart.");
    await page.locator(".f-product-options .f-add-feedback a").click();
    await page.waitForURL(`**/${locale}/cart`);
    const credentials = await register(page, context, locale);
    assert.equal(
      await page.locator(".f-account [role=alert]").count(),
      0,
      "guest cart linked without error",
    );
    const cartCookie = (await context.cookies()).find(
      (c) => c.name === storefrontCartCookieName,
    );
    const linked = await fetch(
      `${api}/store/carts/${cartCookie.value}?fields=+customer_id`,
      { headers: { "x-publishable-api-key": key } },
    ).then((r) => r.json());
    assert.equal(
      linked.cart.customer_id,
      credentials.id,
      "guest cart belongs to signed-in customer",
    );
    assert.ok(
      linked.cart.items.some(
        (item) => item.variant_id === addedVariant && item.quantity === 1,
      ),
      "The actual added item survives guest cart transfer",
    );
    const cookie = (await context.cookies()).find(
      (c) => c.name === "bubbles-customer",
    );
    assert.equal(cookie.httpOnly, true);
    assert.equal(cookie.sameSite, "Lax");
    assert.ok(
      !(await page.evaluate(() => document.cookie)).includes(
        "bubbles-customer",
      ),
    );
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    assert.ok(
      (await page.locator("#orders").innerText()).includes(
        ar ? "لا توجد طلبات" : "No orders",
      ),
    );
    const profile = page.locator("#profile form");
    await profile.locator("[name=first_name]").fill("Updated");
    await profile.getByRole("button").click();
    await page.waitForURL("**/account?saved=profile#profile");
    await page.reload();
    await expect(page.locator("#profile input[name=first_name]")).toHaveValue(
      "Updated",
    );
    const addDetails = page.locator(".f-add-address");
    await addDetails.locator("summary").click();
    await fillAddress(addDetails.locator("form"), "Test home");
    await addDetails.getByRole("button").click();
    await page.waitForURL("**/account?saved=address#addresses");
    await expect(page.locator(".f-saved-address")).toHaveCount(1);
    const card = page.locator(".f-saved-address");
    const addressId = await card
      .locator("input[name=address]")
      .first()
      .inputValue();
    await card.locator("details").first().locator("summary").click();
    await card
      .locator("details")
      .first()
      .locator("[name=city]")
      .fill("Test city");
    await card.locator("details").first().getByRole("button").click();
    await page.waitForLoadState("networkidle");
    await page.reload();
    await expect(page.locator(".f-saved-address address")).toContainText(
      "Test city",
    );
    // Apply the saved address to the genuinely transferred cart, then check native state.
    await page.goto(`${base}/${locale}/checkout`);
    const saved = page.locator("[data-saved-checkout-address]");
    await expect(saved).toBeVisible();
    await saved.locator("[name=saved_address]").selectOption(addressId);
    await saved.locator("[name=confirm]").check();
    await saved.getByRole("button").click();
    await expect(saved.locator("[role=status]")).toBeVisible();
    await expect(page.locator("input[name=city]")).toHaveValue("Test city");
    const appliedResponse = await fetch(
      `${api}/store/carts/${cartCookie.value}?fields=+customer_id`,
      { headers: { "x-publishable-api-key": key } },
    );
    assert.equal(appliedResponse.status, 200);
    const applied = (await appliedResponse.json()).cart;
    assert.equal(applied.customer_id, credentials.id);
    assert.equal(applied.shipping_address.city, "Test city");
    assert.equal(applied.billing_address.city, "Test city");
    assert.equal(applied.metadata.checkout_delivery_revision, null);
    await accessibility(page);
    await page.goto(`${base}/${locale}/account`);
    for (const width of [320, 390, 768, 820, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `account overflow ${locale}/${width}`,
      );
    }
    await accessibility(page);
    await page.screenshot({
      path: `.local/ui-checks/customer-${locale}.png`,
      fullPage: true,
    });
    // A second authenticated customer cannot mutate the first customer's saved address.
    const second = await browser.newContext();
    const other = await second.newPage();
    await register(other, second, locale);
    const addOther = other.locator(".f-add-address");
    await addOther.locator("summary").click();
    await fillAddress(addOther.locator("form"), "Other test address");
    await addOther.getByRole("button").click();
    await other.waitForLoadState("networkidle");
    const remove = other.locator(".f-saved-address details").last();
    await remove.locator("summary").click();
    await remove
      .locator("input[name=address]")
      .evaluate((input, id) => (input.value = id), addressId);
    await remove.getByRole("button").click();
    await other.waitForURL("**/account?error=address#addresses");
    await expect(other.locator(".f-saved-address")).toHaveCount(1);
    await page.reload();
    await expect(page.locator(".f-saved-address address")).toContainText(
      "Test city",
    );
    await second.close();
    // Remove this customer's own address, then clear session and cart on sign-out.
    const removeOwn = page.locator(".f-saved-address details").last();
    await removeOwn.locator("summary").click();
    await removeOwn.getByRole("button").click();
    await page.waitForLoadState("networkidle");
    await expect(page.locator(".f-saved-address")).toHaveCount(0);
    const stale = await context.newPage();
    await stale.goto(`${base}/${locale}/account`);
    await page.locator(".f-account-heading form").getByRole("button").click();
    await page.waitForURL("**/account?saved=signout");
    assert.equal(
      (await context.cookies()).some((c) =>
        ["bubbles-customer", "bubbles-cart", "bubbles-cart-preview"].includes(
          c.name,
        ),
      ),
      false,
    );
    await expect(page.locator(".f-account-auth")).toBeVisible();
    await stale.locator("#profile form").getByRole("button").click();
    await stale.waitForURL("**/account?error=profile#profile");
    await expect(stale.locator(".f-account-auth")).toBeVisible();
    await stale.close();
    // Login works without JS too; it does not need a browser-visible API token.
    const noJS = await browser.newContext({ javaScriptEnabled: false });
    const np = await noJS.newPage();
    await np.goto(`${base}/${locale}/account`);
    const nf = np.locator(".f-account-auth form");
    await nf.locator("[name=email]").fill(credentials.email);
    await nf.locator("[name=password]").fill(credentials.password);
    await nf.getByRole("button").click();
    await np.waitForURL("**/account?saved=signin");
    await expect(np.locator("#profile")).toBeVisible();
    await noJS.close();
    // An expired/invalid cookie is a guest state, not a server error or leaked profile.
    await context.addCookies([
      {
        name: "bubbles-customer",
        value: "invalid-test-session",
        domain: "127.0.0.1",
        path: "/",
        httpOnly: true,
      },
    ]);
    await page.goto(`${base}/${locale}/account`);
    await expect(page.locator(".f-account-auth")).toBeVisible();
    assert.equal(await page.locator("#profile").count(), 0);
    assert.deepEqual(errors, []);
    await context.close();
    console.log(
      `PASS customer ${locale}: register, rejected login, profile save/reload, own-address CRUD, cross-customer mutation rejected, saved-address checkout/native cart ownership and delivery invalidation, real empty orders, HttpOnly session, logout/cart clear, no-JS login, invalid-session guard, six widths, axe, no hydration errors.`,
    );
  }
} finally {
  await browser.close();
  // Only delete customers created by this test; credentials/tokens are never printed.
  if (created.length) {
    const auth = await fetch(`${api}/auth/user/emailpass`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(cleanupAccounts.admin),
    }).then((r) => r.json());
    assert.ok(auth.token, "cleanup authentication");
    for (const id of created) {
      const res = await fetch(`${api}/admin/customers/${id}`, {
        method: "DELETE",
        headers: { authorization: `Bearer ${auth.token}` },
      });
      assert.equal(res.status, 200, "cleanup test customer");
    }
  }
}
