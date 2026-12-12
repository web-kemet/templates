import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const require = createRequire(
  new URL("../apps/backend/package.json", import.meta.url),
);
const sharp = require("sharp");
const api = "http://127.0.0.1:9000",
  dashboard = "http://127.0.0.1:3001",
  storefront = "http://127.0.0.1:3000";
const accounts = JSON.parse(readFileSync(".local/accounts.json"));
const { token } = await (
  await fetch(api + "/auth/user/emailpass", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(accounts.admin),
  })
).json();
async function admin(path, body, method, auth = true) {
  return fetch(api + "/admin" + path, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      "content-type": "application/json",
      ...(auth ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}
async function current() {
  const r = await admin("/media-library");
  assert.equal(r.status, 200);
  return r.json();
}
const stores = await (await admin("/stores?fields=+metadata")).json();
const original = stores.stores[0];
const initial = await current();
const ids = [];
const png = await sharp({
  create: { width: 32, height: 24, channels: 4, background: "#0f7d73" },
})
  .png()
  .toBuffer();
const base = {
  operation: "upload",
  content: png.toString("base64"),
  alt_en: "Library test image",
  alt_ar: "صورة اختبار المكتبة",
};
async function upload(patch = {}) {
  return admin("/media-library", {
    ...base,
    _revision: (await current()).revision,
    ...patch,
  });
}
const browser = await launchBrowser();
try {
  const tooLarge = Buffer.alloc(5 * 1024 * 1024 + 1).toString("base64");
  assert.equal((await upload({ content: tooLarge })).status, 400);
  const huge = await sharp({
    create: { width: 5000, height: 4001, channels: 3, background: "#ffffff" },
  })
    .png()
    .toBuffer();
  assert.equal(
    (await upload({ content: huge.toString("base64") })).status,
    400,
  );
  assert.equal(
    (await admin("/media-library", base, undefined, false)).status,
    401,
  );
  for (const patch of [
    {
      content: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg"/>',
      ).toString("base64"),
    },
    {
      content: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).toString(
        "base64",
      ),
    },
    { alt_en: "" },
    { content: "not base64" },
    { operation: "delete" },
  ])
    assert.equal((await upload(patch)).status, 400);
  const before = await current();
  assert.equal((await upload()).status, 200);
  let asset = (await current()).assets[0];
  ids.push(asset.id);
  assert.equal(asset.width, 32);
  assert.equal(asset.height, 24);
  assert.ok(asset.url.startsWith("/media/"));
  assert.equal((await upload({ _revision: before.revision })).status, 409);
  for (const origin of [dashboard, storefront]) {
    const r = await fetch(origin + asset.url);
    assert.equal(r.status, 200);
    const image = await sharp(Buffer.from(await r.arrayBuffer())).metadata();
    assert.equal(image.format, "webp");
    assert.equal(image.width, 32);
    assert.ok(!image.exif);
  }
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
    await page.goto(`${dashboard}/${locale}/media`);
    const uploadForm = page
      .locator("form")
      .filter({ has: page.locator("[name=image]") });
    await uploadForm
      .locator("[name=image]")
      .setInputFiles({ name: "test.png", mimeType: "image/png", buffer: png });
    await uploadForm.locator("[name=alt_en]").fill(`Browser image ${locale}`);
    await uploadForm.locator("[name=alt_ar]").fill("صورة المتصفح");
    await Promise.all([
      page.waitForResponse(
        (r) =>
          r.request().method() === "POST" &&
          new URL(r.url()).pathname.endsWith("/media"),
      ),
      uploadForm.locator("button[type=submit]").click(),
    ]);
    await expect(page.locator("section img").first()).toHaveAttribute(
      "alt",
      locale === "ar" ? "صورة المتصفح" : `Browser image ${locale}`,
    );
    const uploaded = (await current()).assets[0];
    ids.push(uploaded.id);
    await page.reload();
    const edit = page
      .locator("section")
      .filter({ has: page.locator(`img[src="${uploaded.url}"]`) })
      .last();
    await edit.locator("[name=alt_en]").fill(`Updated browser image ${locale}`);
    await edit.locator("button[type=submit]").click();
    await expect(edit.locator("[role=status]")).toBeVisible();
    await page.reload();
    await expect(page.locator(`img[src="${uploaded.url}"]`)).toHaveAttribute(
      "alt",
      locale === "ar" ? "صورة المتصفح" : `Updated browser image ${locale}`,
    );
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `media overflow ${width}`,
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
      `PASS media ${locale}: browser upload, persisted alt edits, reusable relative media URL, four widths and axe.`,
    );
  }
} finally {
  const changed = (await current()).assets.filter(
    (a) => !initial.assets.some((b) => b.id === a.id),
  );
  const now = await (await admin("/stores?fields=+metadata")).json();
  assert.equal(
    (
      await admin(`/stores/${original.id}`, {
        metadata: {
          ...now.stores[0].metadata,
          platform_media: original.metadata?.platform_media || [],
        },
      })
    ).status,
    200,
  );
  for (const asset of changed)
    assert.equal(
      (
        await admin(
          "/uploads/" + encodeURIComponent(asset.id),
          undefined,
          "DELETE",
        )
      ).status,
      200,
    );
  await browser.close();
}
console.log(
  "PASS media: unauthorized uploads, SVG, corrupt images, invalid base64/alt and stale writes rejected; WebP re-encode and same-origin serving verified; temporary records/files removed.",
);
