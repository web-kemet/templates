import { storefrontCartCookieName } from "./storefront-cart-cookie.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const api = "http://127.0.0.1:9000",
  base = "http://127.0.0.1:3000";
const accounts = JSON.parse(readFileSync(".local/accounts.json"));
async function auth(kind) {
  const r = await fetch(
    api + `/auth/${kind === "admin" ? "user" : "customer"}/emailpass`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: accounts[kind].email,
        password: accounts[kind].password,
      }),
    },
  );
  assert.equal(r.status, 200);
  return (await r.json()).token;
}
const adminToken = await auth("admin");
const keyResponse = await fetch(api + "/admin/api-keys?type=publishable", {
  headers: { authorization: `Bearer ${adminToken}` },
});
const key = (await keyResponse.json()).api_keys.find(
  (k) => k.title === "bubbles development",
).token;
async function admin(path, body, method) {
  const r = await fetch(api + "/admin" + path, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      authorization: `Bearer ${adminToken}`,
      "content-type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.equal(r.status, 200, `${path}: ${r.status}`);
  return r.json();
}
const couponCode =
  "CHECKOUT_" + randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
const { promotion } = await admin("/promotions", {
  code: couponCode,
  type: "standard",
  status: "active",
  is_automatic: false,
  application_method: {
    type: "percentage",
    target_type: "order",
    allocation: "across",
    value: 10,
  },
});
async function store(path, body, token) {
  const r = await fetch(api + "/store" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "content-type": "application/json",
      "x-publishable-api-key": key,
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.equal(r.status, 200, `${path}: ${r.status}`);
  return r.json();
}
const region = (await store("/regions")).regions.find(
  (r) => r.currency_code === "sar",
);
const channel = (await admin("/sales-channels")).sales_channels.find(
  (c) => c.name === "bubbles storefront",
);
const shippingOption = (await admin("/shipping-options")).shipping_options[0];
const { product } = await admin("/products", {
  title: "Checkout fixture",
  handle: "checkout-" + randomUUID(),
  status: "published",
  shipping_profile_id: shippingOption.shipping_profile_id,
  sales_channels: [{ id: channel.id }],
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
const variant = product.variants[0];
async function newCart(token) {
  const { cart } = await store("/carts", { region_id: region.id }, token);
  await store(`/carts/${cart.id}/line-items`, {
    variant_id: variant.id,
    quantity: 2,
  });
  await store(`/carts/${cart.id}`, { promo_codes: [couponCode] });
  return cart.id;
}
async function submit(page, form) {
  const [response] = await Promise.all([
    page.waitForResponse(
      (r) =>
        r.request().method() === "POST" &&
        new URL(r.url()).pathname.endsWith("/checkout"),
    ),
    form.locator("button[type=submit]").click(),
  ]);
  await response.finished();
  await expect(form).toHaveAttribute("aria-busy", "false");
}
const browser = await launchBrowser();
try {
  for (const locale of ["en", "ar"])
    for (const signed of [false, true]) {
      const token = signed ? await auth("customer") : undefined;
      const id = await newCart(token);
      const context = await browser.newContext({ reducedMotion: "reduce" });
      await context.addCookies([
        {
          name: storefrontCartCookieName,
          value: id,
          url: base,
          httpOnly: true,
          sameSite: "Lax",
        },
        ...(token
          ? [
              {
                name: "bubbles-customer",
                value: token,
                url: base,
                httpOnly: true,
                sameSite: "Lax",
              },
            ]
          : []),
      ]);
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error" && /hydrat|didn't match/i.test(m.text()))
          errors.push(m.text());
      });
      await page.goto(`${base}/${locale}/checkout`);
      const address = page.locator(".f-address");
      for (const [name, value] of Object.entries({
        first_name: "Hadi",
        last_name: "Checkout",
        address_1: "12 Test Street",
        address_2: "Unit 2",
        city: "Riyadh",
        postal_code: "12",
        email: accounts.customer.email,
        phone: "+966 50 123 4567",
      }))
        await address.locator(`[name=${name}]`).fill(value);
      await submit(page, address);
      await expect(address.locator("[name=postal_code]")).toHaveAttribute(
        "aria-invalid",
        "true",
      );
      await expect(address.locator("[name=first_name]")).toHaveValue("Hadi");
      assert.ok(
        !(await store(`/carts/${id}`)).cart.shipping_address?.address_1,
      );
      await address
        .locator("[name=postal_code]")
        .fill(locale === "ar" ? "١٢٣٤٥" : "12345");
      await submit(page, address);
      await expect(address.locator("[role=status]")).toBeVisible();
      await expect(page.locator(".f-delivery-form")).toBeVisible();
      let cart = (await store(`/carts/${id}`)).cart;
      assert.equal(cart.shipping_address.postal_code, "12345");
      assert.equal(
        cart.billing_address.address_1,
        cart.shipping_address.address_1,
      );
      if (signed) assert.ok(cart.customer_id);
      const shipping = page.locator(".f-delivery-form");
      await shipping.locator("[type=radio]").first().check();
      await address.locator("[name=city]").fill("Jeddah");
      await expect(shipping.locator("button[type=submit]")).toBeDisabled();
      await submit(page, address);
      await shipping.locator("[type=radio]").first().check();
      await expect(shipping.locator("button[type=submit]")).toBeEnabled();
      // A second tab changes the persisted address after the form was rendered.
      cart = (await store(`/carts/${id}`)).cart;
      await store(`/carts/${id}`, {
        shipping_address: {
          ...Object.fromEntries(
            [
              "first_name",
              "last_name",
              "address_1",
              "address_2",
              "city",
              "postal_code",
              "country_code",
              "phone",
            ].map((k) => [k, cart.shipping_address[k] || ""]),
          ),
          city: "Dammam",
        },
      });
      await submit(page, shipping);
      await expect(shipping.locator("[role=alert]")).toContainText(
        locale === "ar" ? "تغيّرت" : "changed",
      );
      await page.reload();
      await page.locator(".f-delivery-form [type=radio]").first().check();
      await submit(page, page.locator(".f-delivery-form"));
      await expect(
        page.locator(".f-delivery-form .f-help").last(),
      ).toContainText(locale === "ar" ? "مؤكّدة" : "confirmed for this cart");
      cart = (await store(`/carts/${id}`)).cart;
      assert.ok(cart.shipping_methods.length);
      assert.equal(cart.shipping_subtotal, 15);
      assert.ok(cart.total > cart.item_subtotal);
      assert.ok(cart.metadata.checkout_delivery_revision);
      assert.ok(
        Math.abs(cart.discount_subtotal - cart.item_subtotal * 0.1) < 0.00001,
      );
      await expect(page.locator(".f-totals dd").last()).toHaveText(
        new Intl.NumberFormat(locale, {
          style: "currency",
          currency: cart.currency_code.toUpperCase(),
        }).format(cart.total),
      );
      await page.reload();
      await expect(address.locator("[name=city]")).toHaveValue("Dammam");
      // Forged option must not replace a valid selection.
      await page
        .locator(".f-delivery-form [type=radio]")
        .first()
        .evaluate((el) => (el.value = "so_not_eligible"));
      await submit(page, page.locator(".f-delivery-form"));
      await expect(page.locator(".f-delivery-form [role=alert]")).toContainText(
        locale === "ar" ? "لم تعد" : "no longer",
      );
      assert.equal(
        (await store(`/carts/${id}`)).cart.shipping_methods[0]
          .shipping_option_id,
        cart.shipping_methods[0].shipping_option_id,
      );
      await page.reload();
      await expect(
        page.getByRole("button", {
          name:
            locale === "ar"
              ? "إتمام الطلب — غير متاح"
              : "Place order — unavailable",
        }),
      ).toBeDisabled();
      for (const width of [320, 390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 950 });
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
        axe.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
        [],
      );
      assert.deepEqual(errors, []);
      await context.close();
      console.log(
        `PASS checkout ${locale} ${signed ? "customer" : "guest"}: preserved invalid address, region country, Arabic postal, billing copy, dirty/stale guards, eligible shipping/totals, forged option rejection, persistence, five widths/axe, payment disabled.`,
      );
    }
  for (const locale of ["en", "ar"]) {
    const id = await newCart();
    const context = await browser.newContext({ javaScriptEnabled: false });
    await context.addCookies([
      {
        name: storefrontCartCookieName,
        value: id,
        url: base,
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
    const page = await context.newPage();
    await page.goto(`${base}/${locale}/checkout`);
    const address = page.locator(".f-address");
    for (const [name, value] of Object.entries({
      first_name: "NoScript",
      last_name: "Checkout",
      address_1: "42 Example Street",
      city: "Riyadh",
      postal_code: "12",
      email: accounts.customer.email,
    }))
      await address.locator(`[name=${name}]`).fill(value);
    await address.locator("button[type=submit]").click();
    await expect(address.locator("[name=first_name]")).toHaveValue("NoScript");
    await expect(address.locator("[name=postal_code]")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await address.locator("[name=postal_code]").fill("12345");
    await address.locator("button[type=submit]").click();
    await expect(page.locator(".f-delivery-form")).toBeVisible();
    await page.locator(".f-delivery-form [type=radio]").first().check();
    await page.locator(".f-delivery-form button[type=submit]").click();
    await expect(page.locator(".f-delivery-form .f-help").last()).toContainText(
      locale === "ar" ? "مؤكّدة" : "confirmed for this cart",
    );
    await context.close();
    console.log(
      `PASS checkout ${locale}: no-JavaScript address validation preserves entries, address save, delivery selection and totals.`,
    );
  }
  const { shipping_profile: otherProfile } = await admin("/shipping-profiles", {
    name: "Coverage test " + randomUUID(),
    type: "default",
  });
  let other;
  try {
    other = (
      await admin("/products", {
        title: "Unsupported delivery fixture",
        handle: "coverage-" + randomUUID(),
        status: "published",
        shipping_profile_id: otherProfile.id,
        sales_channels: [{ id: channel.id }],
        options: [{ title: "Option", values: ["Test"] }],
        variants: [
          {
            title: "Test",
            manage_inventory: false,
            options: { Option: "Test" },
            prices: [{ currency_code: "sar", amount: 20 }],
          },
        ],
      })
    ).product;
    for (const mixed of [false, true]) {
      const { cart } = await store("/carts", { region_id: region.id });
      if (mixed)
        await store(`/carts/${cart.id}/line-items`, {
          variant_id: variant.id,
          quantity: 1,
        });
      await store(`/carts/${cart.id}/line-items`, {
        variant_id: other.variants[0].id,
        quantity: 1,
      });
      await store(`/carts/${cart.id}`, {
        email: accounts.customer.email,
        shipping_address: {
          first_name: "Coverage",
          last_name: "Test",
          address_1: "Example Street",
          city: "Riyadh",
          postal_code: "12345",
          country_code: "sa",
        },
      });
      const response = await fetch(
        api + `/store/carts/${cart.id}/shipping-methods`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-publishable-api-key": key,
          },
          body: JSON.stringify({ option_id: shippingOption.id }),
        },
      );
      assert.equal(response.status, 400);
      assert.equal(
        (await store(`/carts/${cart.id}`)).cart.shipping_methods.length,
        0,
      );
      for (const locale of ["en", "ar"]) {
        const ctx = await browser.newContext();
        await ctx.addCookies([
          {
            name: storefrontCartCookieName,
            value: cart.id,
            url: base,
            httpOnly: true,
            sameSite: "Lax",
          },
        ]);
        const page = await ctx.newPage();
        await page.goto(`${base}/${locale}/checkout`);
        await expect(page.locator(".f-delivery-form")).toHaveCount(0);
        await expect(
          page.getByText(
            locale === "ar"
              ? "لا تتوفر طرق توصيل لهذا العنوان والسلّة حالياً."
              : "No delivery methods are available for this address and cart.",
            { exact: false },
          ),
        ).toBeVisible();
        await ctx.close();
      }
      console.log(
        `PASS coverage ${mixed ? "mixed profiles" : "unsupported profile"}: en/ar unavailable, native shipping-method POST rejected with no mutation.`,
      );
    }
  } finally {
    if (other) await admin(`/products/${other.id}`, undefined, "DELETE");
    await admin(`/shipping-profiles/${otherProfile.id}`, undefined, "DELETE");
  }
  const empty = await browser.newPage();
  await empty.goto(base + "/en/checkout");
  await expect(empty.locator(".f-empty")).toBeVisible();
  await empty.close();
} finally {
  await browser.close();
  await admin(`/products/${product.id}`, undefined, "DELETE");
  await admin(`/promotions/${promotion.id}`, undefined, "DELETE");
}
