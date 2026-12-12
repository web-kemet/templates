import AxeBuilder from "@axe-core/playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { launchBrowser } from "./browser.mjs";
const api = "http://127.0.0.1:9000";
const a = JSON.parse(readFileSync(".local/accounts.json"));
const login = await fetch(api + "/auth/user/emailpass", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(a.admin),
});
assert.equal(login.status, 200);
const { token } = await login.json();
async function request(body, auth = true) {
  if (body && auth && body._revision === undefined) {
    const current = await (await request()).json();
    body = { ...body, _revision: current.revision };
  }
  return fetch(api + "/admin/brand-settings", {
    method: body ? "POST" : "GET",
    headers: {
      "content-type": "application/json",
      ...(auth ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}
const response = await request();
assert.equal(response.status, 200);
const { settings: original } = await response.json();
assert.equal((await request(original, false)).status, 401);
const browser = await launchBrowser();
try {
  const alternate = {
    ...original,
    name_en: "Cedar test store",
    name_ar: "متجر الأرز",
    mint: "#225544",
    email: "hello@example.test",
    phone: "+966 50 123 4567",
    address_en: "Example agency address",
    address_ar: "عنوان المتجر التجريبي",
    instagram: "https://example.test/social",
    logo: "/bubbles/icon.png",
    logo_light: "/bubbles/icon.png",
  };
  assert.equal((await request(alternate)).status, 200);
  for (const invalid of [
    { mint: "red;display:none" },
    { logo: "javascript:alert(1)" },
    { logo: "//evil.example/logo.png" },
    { logo: "https://user:pass@example.com/logo.png" },
    { default_locale: "de" },
    { name_en: "" },
  ])
    assert.equal((await request({ ...alternate, ...invalid })).status, 400);
  assert.equal(
    (await (await request()).json()).settings.name_en,
    alternate.name_en,
  );
  const before = await (await request()).json();
  assert.equal(
    (
      await request({
        ...alternate,
        name_en: "Newer edit",
        _revision: before.revision,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await request({
        ...alternate,
        name_en: "Stale edit",
        _revision: before.revision,
      })
    ).status,
    409,
  );
  assert.equal((await (await request()).json()).settings.name_en, "Newer edit");
  for (const locale of ["en", "ar"]) {
    assert.equal((await request(alternate)).status, 200);
    const ctx = await browser.newContext();
    await ctx.addCookies([
      {
        name: "bubbles-merchant",
        value: token,
        url: "http://127.0.0.1:3001",
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
    const page = await ctx.newPage();
    await page.goto(`http://127.0.0.1:3001/${locale}/settings`);
    await expect(page.locator("[name=name_en]")).toHaveValue(alternate.name_en);
    await page.locator("[name=name_en]").fill(alternate.name_en + " updated");
    await page.locator("button[type=submit]").last().click();
    await expect(
      page
        .locator("[role=status]")
        .filter({ hasText: locale === "ar" ? "حُفظت" : "Settings saved" }),
    ).toBeVisible();
    await page.reload();
    await expect(page.locator("[name=name_en]")).toHaveValue(
      alternate.name_en + " updated",
    );
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `dashboard overflow ${width}`,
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
    await page.locator("[name=logo]").fill("javascript:invalid");
    await page.locator("[name=name_en]").fill("Retained invalid form");
    await page.locator("button[type=submit]").last().click();
    await expect(page.locator("form [role=alert]")).toBeVisible();
    await expect(page.locator("[name=name_en]")).toHaveValue(
      "Retained invalid form",
    );
    await expect(page.locator("[name=logo]")).toHaveValue("javascript:invalid");
    await page.locator("[name=ink]").fill("#fcfdfd");
    await expect(
      page.getByText(locale === "ar" ? "تحذير:" : "Warning:", { exact: false }),
    ).toBeVisible();
    await page.goto(`http://127.0.0.1:3000/${locale}/shop`);
    await expect(page).toHaveTitle(
      locale === "ar" ? alternate.name_ar : alternate.name_en + " updated",
    );
    await expect(page.locator(".f-header .f-logo img")).toHaveAttribute(
      "src",
      alternate.logo_light,
    );
    assert.equal(
      await page.evaluate(() =>
        getComputedStyle(document.body)
          .getPropertyValue("--color-sparkling-mint")
          .trim(),
      ),
      alternate.mint,
    );
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    await page.goto(`http://127.0.0.1:3000/${locale}/contact`);
    await expect(page.locator(".f-contact-info")).toContainText(
      alternate.email,
    );
    await expect(page.locator(".f-contact-info")).toContainText(
      alternate.phone,
    );
    await expect(page.locator(".f-contact-info")).toContainText(
      alternate[locale === "ar" ? "address_ar" : "address_en"],
    );
    await ctx.close();
    console.log(
      `PASS branding ${locale}: dashboard save/reload, storefront title/logo/theme, responsive second-brand presentation.`,
    );
  }
  assert.equal(
    (await request({ ...alternate, locales: "ar", default_locale: "ar" }))
      .status,
    200,
  );
  for (const path of ["/en/shop", "/shop", "/en/shop?lang=en"]) {
    const r = await fetch("http://127.0.0.1:3000" + path, {
      redirect: "manual",
      headers: { "accept-language": "en-US" },
    });
    assert.equal(r.status, 307);
    assert.equal(
      new URL(r.headers.get("location"), "http://127.0.0.1:3000").pathname,
      "/ar/shop",
    );
  }
  assert.equal(
    (await request({ ...alternate, default_locale: "ar" })).status,
    200,
  );
  const defaultResponse = await fetch("http://127.0.0.1:3000/shop", {
    redirect: "manual",
    headers: { "accept-language": "fr" },
  });
  assert.equal(
    new URL(defaultResponse.headers.get("location"), "http://127.0.0.1:3000")
      .pathname,
    "/ar/shop",
  );
  console.log(
    "PASS branding: stale edits rejected; failed forms retain values; low-contrast warning; enabled/default storefront locale routing.",
  );
} finally {
  assert.equal((await request(original)).status, 200);
  await browser.close();
}
console.log(
  "PASS branding: unauthorized writes rejected; unsafe colors/URLs and invalid locale/name rejected; original bubbles settings restored.",
);
