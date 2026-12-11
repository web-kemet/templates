import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import { mkdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";

mkdirSync(".local/ui-checks", { recursive: true });
const browser = await launchBrowser();
const failures = [];
try {
  for (const port of [3000, 3001]) {
    for (const locale of ["en", "ar"]) {
      const context = await browser.newContext({
        locale: locale === "ar" ? "ar-SA" : "en-US",
      });
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (
          message.type() === "error" &&
          /hydrat|server rendered|didn't match/i.test(message.text())
        )
          errors.push(message.text());
      });
      const response = await page.goto(
        `http://127.0.0.1:${port}/${locale}/dev/components`,
        { waitUntil: "networkidle" },
      );
      assert.equal(response.status(), 200);
      assert.equal(await page.locator("html").getAttribute("lang"), locale);
      assert.equal(
        await page.locator("html").getAttribute("dir"),
        locale === "ar" ? "rtl" : "ltr",
      );
      await page.evaluate(() => document.fonts.ready);
      for (const width of [320, 390, 768, 820, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          `overflow: ${port}/${locale} @ ${width}`,
        );
        await page.screenshot({
          path: `.local/ui-checks/${port}-${locale}-${width}.png`,
          fullPage: true,
          caret: "initial",
        });
      }
      const axe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      if (axe.violations.length)
        failures.push({
          port,
          locale,
          violations: axe.violations.map((v) => ({
            id: v.id,
            targets: v.nodes.map((n) => n.target),
          })),
        });
      const english = locale === "en";
      const trigger = page.getByRole("button", {
        name: english ? "Open dialog" : "افتح النافذة",
        exact: true,
      });
      await trigger.click();
      const dialog = page.getByRole("dialog");
      await dialog.waitFor();
      for (let i = 0; i < 4; i++) {
        await page.keyboard.press("Tab");
        await expect
          .poll(() =>
            dialog.evaluate((el) => el.contains(document.activeElement)),
          )
          .toBe(true);
      }
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      await expect(trigger).toBeFocused();
      await page
        .getByRole("button", {
          name: english ? "Test validation" : "اختبر التحقّق",
        })
        .click();
      assert.equal(await page.locator("form").getByRole("alert").count(), 2);
      await page
        .getByRole("textbox", {
          name: english ? "Display name" : "الاسم الظاهر",
          exact: true,
        })
        .fill(english ? "Demo" : "تجربة");
      await page
        .getByRole("textbox", {
          name: english ? "Email address" : "البريد الإلكتروني",
          exact: true,
        })
        .fill("preview@bubbles.example");
      await page
        .getByRole("button", {
          name: english ? "Test validation" : "اختبر التحقّق",
        })
        .click();
      await page
        .getByRole("status")
        .filter({ hasText: english ? "Validation passed" : "نجح التحقّق" })
        .waitFor();
      await page
        .getByRole("textbox", {
          name: english ? "Find an example product" : "ابحث عن منتج توضيحي",
        })
        .fill("no-matching-row");
      assert.equal(
        await page
          .getByRole("cell", {
            name: english
              ? "No matching examples. Try a different search."
              : "لا توجد أمثلة مطابقة. جرّب بحثًا آخر.",
          })
          .count(),
        1,
      );
      await page
        .getByRole("textbox", {
          name: english ? "Find an example product" : "ابحث عن منتج توضيحي",
        })
        .fill("");
      await page
        .getByRole("button", { name: english ? "Next" : "التالي", exact: true })
        .click();
      assert.equal(
        await page
          .getByRole("button", {
            name: english ? "Next" : "التالي",
            exact: true,
          })
          .isDisabled(),
        true,
      );
      await page
        .getByRole("button", {
          name: english ? "Preview action" : "معاينة الإجراء",
          exact: true,
        })
        .click();
      await page
        .getByRole("status")
        .filter({ hasText: english ? "Preview complete" : "اكتملت المعاينة" })
        .waitFor();
      await page.setViewportSize({ width: 390, height: 844 });
      await page
        .getByRole("button", {
          name: english ? "Menu" : "القائمة",
          exact: true,
        })
        .click();
      await page.getByRole("dialog").waitFor();
      await page.keyboard.press("Escape");
      await page.getByRole("dialog").waitFor({ state: "hidden" });
      await page.emulateMedia({ reducedMotion: "reduce" });
      assert.equal(
        await page.evaluate(
          () => matchMedia("(prefers-reduced-motion: reduce)").matches,
        ),
        true,
      );
      assert.deepEqual(errors, [], `browser errors on ${port}/${locale}`);
      await context.close();
      console.log(
        `PASS ${port}/${locale}: six widths, form, dialog/focus, table, preview action, mobile drawer, no page errors`,
      );
    }
    const context = await browser.newContext({ locale: "ar-SA" });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "networkidle" });
    assert.ok(new URL(page.url()).pathname.startsWith("/ar"));
    await page.getByRole("link", { name: "English", exact: true }).click();
    await page.waitForURL(port === 3001 ? `**/en/login` : `**/en`);
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "networkidle" });
    assert.ok(
      new URL(page.url()).pathname.startsWith("/en"),
      "manual preference did not persist",
    );
    await context.close();
    const noJs = await browser.newContext({ javaScriptEnabled: false });
    const noJsPage = await noJs.newPage();
    await noJsPage.goto(`http://127.0.0.1:${port}/ar`);
    assert.equal(await noJsPage.locator("h1").isVisible(), true);
    await noJs.close();
  }
  assert.deepEqual(
    failures,
    [],
    `Accessibility violations: ${JSON.stringify(failures)}`,
  );
  console.log(
    "PASS: both apps, Arabic/English, WCAG A/AA axe scans, locale detection/persistence, server-visible content without JS. Screenshots: .local/ui-checks/",
  );
} finally {
  await browser.close();
}
