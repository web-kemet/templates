import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const api = "http://127.0.0.1:9000",
  dashboard = "http://127.0.0.1:3001",
  storefront = "http://127.0.0.1:3000";
const accounts = JSON.parse(readFileSync(".local/accounts.json"));
const login = await fetch(api + "/auth/user/emailpass", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(accounts.admin),
});
assert.equal(login.status, 200);
const { token } = await login.json();
async function admin(path, body, authenticated = true) {
  return fetch(api + "/admin" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "content-type": "application/json",
      ...(authenticated ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}
const keys = await (await admin("/api-keys?type=publishable")).json();
const key = keys.api_keys.find((k) => k.title === "bubbles development").token;
async function publicContent() {
  const r = await fetch(api + "/store/storefront-content", {
    headers: { "x-publishable-api-key": key },
  });
  assert.equal(r.status, 200);
  return (await r.json()).content;
}
async function current() {
  const r = await admin("/storefront-content");
  assert.equal(r.status, 200);
  return r.json();
}
async function write(values, operation = "save", revision) {
  return admin("/storefront-content", {
    ...values,
    _operation: operation,
    _revision: revision || (await current()).revision,
  });
}
const original = await current();
const browser = await launchBrowser();
try {
  assert.equal((await admin("/storefront-content", {}, false)).status, 401);
  assert.equal(
    (
      await write({
        ...original.draft,
        navigation: "shop,https://example.test",
      })
    ).status,
    400,
  );
  const draft = {
    ...original.draft,
    home_title_en: "Private draft heading",
    home_title_ar: "عنوان المسودة الخاصة",
  };
  const before = await current();
  assert.equal((await write(draft)).status, 200);
  assert.deepEqual(await publicContent(), original.published);
  assert.equal(
    (
      await write(
        { ...draft, home_title_en: "Stale overwrite" },
        "save",
        before.revision,
      )
    ).status,
    409,
  );
  for (const locale of ["en", "ar"]) {
    const ctx = await browser.newContext();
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
      .locator(`[name=home_title_${locale}]`)
      .fill(
        locale === "ar" ? "واجهة تجريبية منشورة" : "Published test storefront",
      );
    await page.locator("[name=navigation]").fill("shop,home,contact");
    await page
      .locator(`[name=privacy_${locale}]`)
      .fill(
        locale === "ar"
          ? "سياسة تجريبية\n<script>window.contentInjected=true</script>"
          : "Example policy\n<script>window.contentInjected=true</script>",
      );
    await page.locator("[name=_operation][value=save]").click();
    await expect(page.locator("form [role=status]")).toContainText(
      locale === "ar" ? "حُفظت" : "Draft saved",
    );
    const saved = await current();
    assert.deepEqual(await publicContent(), original.published);
    await page
      .getByRole("button", {
        name:
          locale === "ar"
            ? "معاينة التعديلات الحالية"
            : "Preview current edits",
        exact: true,
      })
      .click();
    await expect(
      page.frameLocator(".m-storefront-preview iframe").locator(".f-intro h1"),
    ).toHaveText(saved.draft[`home_title_${locale}`]);
    await page.keyboard.press("Escape");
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
    await page.locator("[name=_operation][value=publish]").click();
    await expect(page.locator("form [role=status]")).toContainText(
      locale === "ar" ? "نُشر" : "Content published",
    );
    await page.goto(`${storefront}/${locale}`);
    await expect(page.locator("h1")).toHaveText(
      saved.draft[`home_title_${locale}`],
    );
    await expect(page.locator(".f-desktop-nav a")).toHaveCount(3);
    await expect(page.locator(".f-mobile-nav nav a")).toHaveCount(3);
    await expect(page.locator(".f-desktop-nav a").first()).toHaveAttribute(
      "href",
      `/${locale}/shop`,
    );
    await page.goto(`${storefront}/${locale}/privacy`);
    await expect(page.locator("main article")).toContainText(
      saved.draft[`privacy_${locale}`],
    );
    assert.ok(!(await page.evaluate(() => window.contentInjected)));
    await page.goto(`${dashboard}/${locale}/content`);
    await page.locator("[name=navigation]").fill("shop,shop");
    await page.locator("[name=_operation][value=save]").click();
    await expect(page.locator("form [role=alert]")).toBeVisible();
    await expect(page.locator("[name=navigation]")).toHaveValue("shop,shop");
    await ctx.close();
    // Restore public content before the next locale's draft-only assertion.
    assert.equal((await write(original.published, "publish")).status, 200);
    assert.equal((await write(original.draft)).status, 200);
    console.log(
      `PASS content ${locale}: private drafts, rendered read-only preview, explicit publish, primary/mobile navigation config, policy plain-text/XSS safety, retained invalid entries, four widths and axe.`,
    );
  }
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
  const nojsPage = await nojs.newPage();
  await nojsPage.goto(dashboard + "/en/content");
  await nojsPage
    .locator("[name=home_title_en]")
    .fill("No JavaScript private draft");
  await nojsPage.locator("[name=_operation][value=save]").click();
  await expect(nojsPage.locator("form [role=status]")).toContainText(
    "Draft saved",
  );
  assert.equal(
    (await current()).draft.home_title_en,
    "No JavaScript private draft",
  );
  assert.deepEqual(await publicContent(), original.published);
  await nojs.close();
  console.log("PASS content: JavaScript-disabled draft save remains private.");
  const imagery = {
    ...original.published,
    slide_count: "1",
    slide_1_name_en: "Agency example",
    slide_1_name_ar: "منتج تجريبي",
    slide_1_image: "/bubbles/icon.png",
    slide_1_hero_image: "/bubbles/icon.png",
    slide_1_background: "/bubbles/lineup.webp",
    slide_1_alt_en: "Custom merchant image",
    slide_1_alt_ar: "صورة مخصصة للمتجر",
  };
  assert.equal(
    (await write({ ...imagery, slide_1_image: "javascript:invalid" }, "save"))
      .status,
    400,
  );
  assert.equal(
    (await write({ ...imagery, slide_count: "0" }, "save")).status,
    400,
  );
  assert.equal((await write(imagery, "save")).status, 200);
  assert.deepEqual(await publicContent(), original.published);
  assert.equal((await write(imagery, "publish")).status, 200);
  for (const locale of ["en", "ar"]) {
    const ctx = await browser.newContext({ reducedMotion: "reduce" });
    const p = await ctx.newPage();
    await p.goto(`${storefront}/${locale}`);
    await expect(p.locator(".f-hero-products img")).toHaveCount(1);
    await expect(p.locator(".f-hero-products img")).toHaveAttribute(
      "src",
      "/bubbles/icon.png",
    );
    await expect(p.locator(".f-hero-products img")).toHaveAttribute(
      "alt",
      locale === "ar" ? imagery.slide_1_alt_ar : imagery.slide_1_alt_en,
    );
    await expect(p.locator(".f-showcase-images img")).toHaveCount(1);
    await expect(p.locator(".f-showcase-images img")).toHaveAttribute(
      "src",
      "/bubbles/icon.png",
    );
    await expect(p.locator(".f-hero-backgrounds img")).toHaveAttribute(
      "src",
      "/bubbles/lineup.webp",
    );
    await ctx.close();
  }
  console.log(
    "PASS content imagery: draft isolation, invalid URL/count rejection, published hero/background/showcase and bilingual alt text, one-slide configuration.",
  );
  // Verify empty policy is genuinely unavailable, not a phantom page.
  assert.equal(
    (await write({ ...original.published, privacy_en: "" }, "publish")).status,
    200,
  );
  assert.equal((await fetch(storefront + "/en/privacy")).status, 404);
} finally {
  assert.equal((await write(original.published, "publish")).status, 200);
  assert.equal((await write(original.draft)).status, 200);
  await browser.close();
}
console.log(
  "PASS content: unauthorized/invalid/stale writes rejected; empty policy 404; original draft and published content restored.",
);
