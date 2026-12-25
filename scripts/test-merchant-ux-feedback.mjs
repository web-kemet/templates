// Bounded regression for reported UI/download failures. Real Next route/components;
// synthetic upstream token only. Not native-auth, real-provider or VPS acceptance.
import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  copyFile,
  cp,
  writeFile,
  symlink,
  readFile,
  rm,
} from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { expect as playwrightExpect } from "@playwright/test";
const expect = playwrightExpect.configure({ timeout: 30000 });
import { launchBrowser } from "./browser.mjs";
const root = resolve(import.meta.dirname, "..");
const previewOnly = process.env.CONTENT_PREVIEW_ONLY === "true";
const { docx: policyDocx, pdf: policyPdf } = createRequire(import.meta.url)(
  "./fixtures/policy-documents.cjs",
);
const req = createRequire(resolve(root, "apps/backend/package.json"));
const { contentDefaults } = req(
  "./.medusa/server/src/lib/storefront-content.js",
);
const { template } = req("./.medusa/server/src/lib/bulk-import/spreadsheet.js");
const starterReviewFixture = {
  ...contentDefaults,
  _revision: "fixture-revision",
  footer_note_en: "Development template",
  products_body_ar:
    "استكشف منتجات bubbles من كتالوج التطوير. التفاصيل والأسعار من Medusa.",
  why_body_en:
    "A quiet place to find your everyday collection. We are building the bubbles experience, from choosing a product to delivery.",
  about_body_en: "Our own merchant story",
  privacy_en: "Development template",
};

const { brandDefaults } = req("./.medusa/server/src/lib/brand-settings.js");
const { POST: validatePreview } = req(
  "./.medusa/server/src/api/admin/storefront-content/preview/route.js",
);

const { POST: extractDocument } = req(
  "./.medusa/server/src/api/admin/policy-documents/extract/route.js",
);
await mkdir(resolve(root, ".local"), { recursive: true });
const temp = await mkdtemp(resolve(root, ".local/merchant-ux-"));
let child, browser, upstream, page;
const logs = [];
let forceError = false,
  forcePreviewError = false,
  calls = 0;
try {
  await symlink(
    resolve(root, "apps/dashboard/node_modules"),
    resolve(temp, "node_modules"),
    "dir",
  );
  for (const p of [
    "components/merchant-content.tsx",
    "components/content-starter-review.tsx",
    "components/content-storefront-preview.tsx",
    "lib/content-preview-actions.tsx",
    "app/api/merchant/content-preview/assets/[...file]/route.ts",
    "components/merchant-shipping.tsx",
    "components/merchant-submit.tsx",
    "lib/merchant-validation.ts",
    "components/policy-document-import.tsx",
    "app/api/merchant/policy-documents/route.ts",
    "lib/merchant-http.ts",
    "components/content-editor-section.tsx",
    "components/merchant-choice-list.tsx",
    "app/merchant.css",
    "app/api/merchant/product-imports/download/route.ts",
  ]) {
    await mkdir(dirname(resolve(temp, p)), { recursive: true });
    await copyFile(resolve(root, "apps/dashboard", p), resolve(temp, p));
    if (p === "app/api/merchant/content-preview/assets/[...file]/route.ts") {
      const copied = resolve(temp, p);
      await writeFile(
        copied,
        (await readFile(copied, "utf8"))
          .replace(
            '"../../../../../../lib/medusa-admin"',
            JSON.stringify(resolve(root, "apps/dashboard/lib/medusa-admin")),
          )
          .replace(
            "process.cwd()",
            JSON.stringify(resolve(root, "apps/dashboard")),
          ),
      );
    }
    // Keep the shared production renderer/styles resolved to their real workspace
    // source when this existing component fixture runs outside apps/dashboard.
    if (
      [
        "components/content-storefront-preview.tsx",
        "lib/content-preview-actions.tsx",
      ].includes(p)
    ) {
      const copied = resolve(temp, p);
      const source = (await readFile(copied, "utf8"))
        .replaceAll("../../storefront/", resolve(root, "apps/storefront") + "/")
        .replace(
          '"./medusa-admin"',
          JSON.stringify(resolve(root, "apps/dashboard/lib/medusa-admin")),
        );
      await writeFile(copied, source);
    }
  }
  await mkdir(resolve(temp, "lib"), { recursive: true });
  await mkdir(resolve(temp, "app/[locale]"), { recursive: true });
  await mkdir(resolve(temp, "public"), { recursive: true });
  await cp(
    resolve(root, "apps/dashboard/public/content-guides"),
    resolve(temp, "public/content-guides"),
    { recursive: true },
  );
  await symlink(
    resolve(root, "apps/storefront/public/bubbles"),
    resolve(temp, "public/bubbles"),
    "dir",
  );
  await writeFile(
    resolve(temp, "public/example.svg"),
    '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="green"/></svg>',
  );
  await writeFile(
    resolve(temp, "package.json"),
    JSON.stringify({ name: "merchant-ux-regression", private: true }),
  );
  await writeFile(
    resolve(temp, "next.config.mjs"),
    `export default {transpilePackages:['@bubbles/locale'],allowedDevOrigins:['127.0.0.1'],outputFileTracingRoot:${JSON.stringify(root)}}`,
  );
  const fixtureTsconfig = JSON.parse(
    await readFile(resolve(root, "apps/dashboard/tsconfig.json"), "utf8"),
  );
  fixtureTsconfig.compilerOptions.noImplicitAny = false; // Generated fixture adapters are intentionally minimal.
  fixtureTsconfig.include = fixtureTsconfig.include.map((path) =>
    path.startsWith("../storefront/types/")
      ? resolve(root, "apps/storefront/types/moyasar-payment-form.d.ts")
      : path,
  );
  await writeFile(
    resolve(temp, "tsconfig.json"),
    JSON.stringify(fixtureTsconfig),
  );
  await writeFile(
    resolve(temp, "app/layout.tsx"),
    `import './merchant.css';export default function Layout({children}){return <html lang="en"><head><title>Merchant UX regression</title></head><body><main className="m-main">{children}</main></body></html>}`,
  );
  await writeFile(
    resolve(temp, "lib/content-actions.ts"),
    `"use server";import {writeFile} from 'node:fs/promises';export async function saveContent(previous, form):Promise<{values:Record<string,string>;notice?:'saved'|'published'|'error'|'invalid'|'conflict'|'unconfirmed'}>{const values=Object.fromEntries([...form.entries()].filter(([k,v])=>typeof v==='string'&&!k.startsWith('$'))) as Record<string,string>;await writeFile(process.cwd()+'/saved.json',JSON.stringify(values));return {values,notice:'saved'};}`,
  );
  await writeFile(
    resolve(temp, "app/[locale]/page.tsx"),
    `import {renderContentPreview} from '../../lib/content-preview-actions';import {MerchantContent} from '../../components/merchant-content';import {MerchantChoiceList} from '../../components/merchant-choice-list';export default async function Page({params}){const {locale}=await params;return <div dir={locale==='ar'?'rtl':'ltr'}><h1>Merchant UX</h1><MerchantChoiceList name="countries" label="Countries" searchLabel="Search countries" choices={[{value:'tr',label:'Türkiye'},{value:'sa',label:'Saudi Arabia',disabled:true}]} /><MerchantContent previewAction={renderContentPreview} locale={locale} initial={${JSON.stringify(starterReviewFixture)}} products={[{handle:'soap-1',title:'Soap One'},{handle:'soap-2',title:'Soap Two'},{handle:'soap-3',title:'Soap Three'},{handle:'soap-4',title:'Soap Four'}]} assets={[{id:'file_1',url:'/example.svg',alt_en:'My soap photo',alt_ar:'صورة صابوني'}]} /></div>}`,
  );
  await writeFile(
    resolve(temp, "lib/shipping-actions.ts"),
    `"use server";import {writeFile} from 'node:fs/promises';export async function saveShipping(form){await writeFile(process.cwd()+'/shipping-saved.json',JSON.stringify(Object.fromEntries([...form.entries()].filter(([k,v])=>typeof v==='string'&&!k.startsWith('$')))));}`,
  );
  await mkdir(resolve(temp, "app/[locale]/shipping"), { recursive: true });
  const shippingFixture = {
    revision: "shipping-fixture",
    channel_id: "channel_1",
    currencies: ["try"],
    countries: [
      { code: "tr", name: "Türkiye" },
      { code: "sa", name: "Saudi Arabia" },
    ],
    profiles: [],
    options: [],
    locations: [
      {
        id: "location_1",
        name: "Dispatch point",
        sales_channels: [{ id: "channel_1" }],
        fulfillment_providers: [{ id: "manual_manual" }],
        fulfillment_sets: [
          {
            id: "set_1",
            name: "Delivery",
            type: "shipping",
            service_zones: [
              {
                id: "zone_1",
                name: "Existing coverage",
                geo_zones: [
                  { type: "country", country_code: "tr" },
                  { type: "country", country_code: "de" },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
  await writeFile(
    resolve(temp, "app/[locale]/shipping/page.tsx"),
    `import {MerchantShipping} from '../../../components/merchant-shipping';export default async function Page({params}){const {locale}=await params;return <div dir={locale==='ar'?'rtl':'ltr'}><MerchantShipping locale={locale} data={${JSON.stringify(shippingFixture)}} /></div>}`,
  );
  upstream = createServer(async (r, s) => {
    calls++;
    if (
      r.headers.authorization !== "Bearer synthetic-ux-token" &&
      !(
        r.url.startsWith("/store/") &&
        r.headers["x-publishable-api-key"] === "synthetic-preview-key"
      )
    ) {
      s.writeHead(401);
      s.end();
      return;
    }
    if (forceError) {
      s.writeHead(500);
      s.end();
      return;
    }
    const u = new URL(r.url, "http://fixture");
    if (u.pathname === "/admin/users/me") {
      s.setHeader("Content-Type", "application/json");
      s.end(
        JSON.stringify({
          user: { id: "fixture_merchant", email: "merchant@example.invalid" },
        }),
      );
      return;
    }
    if (u.pathname === "/admin/brand-settings") {
      s.setHeader("Content-Type", "application/json");
      s.end(JSON.stringify({ settings: brandDefaults }));
      return;
    }
    if (u.pathname === "/admin/storefront-content/preview") {
      if (forcePreviewError) {
        s.writeHead(503);
        s.end();
        return;
      }
      const chunks = [];
      for await (const chunk of r) chunks.push(chunk);
      try {
        await validatePreview(
          { body: JSON.parse(Buffer.concat(chunks).toString()) },
          {
            setHeader: (key, value) => s.setHeader(key, value),
            json: (body) => {
              s.setHeader("Content-Type", "application/json");
              s.end(JSON.stringify(body));
            },
          },
        );
      } catch {
        s.writeHead(400);
        s.end();
      }
      return;
    }
    if (u.pathname.startsWith("/store/")) {
      const body =
        u.pathname === "/store/commerce-settings"
          ? { region_id: "reg_fixture", currency_code: "try" }
          : u.pathname === "/store/regions/reg_fixture"
            ? { region: { id: "reg_fixture", currency_code: "try" } }
            : u.pathname === "/store/products"
              ? { products: [], count: 0 }
              : u.pathname === "/store/blog-posts"
                ? { posts: [], count: 0 }
                : null;
      assert.ok(body, "Unexpected preview read: " + u.pathname);
      s.setHeader("Content-Type", "application/json");
      s.end(JSON.stringify(body));
      return;
    }
    if (u.pathname === "/admin/policy-documents/extract") {
      const chunks = [];
      for await (const chunk of r) chunks.push(chunk);
      let status = 200;
      return extractDocument(
        {
          body: JSON.parse(Buffer.concat(chunks).toString()),
          auth_context: { actor_type: "user", actor_id: "user_policyFixture" },
        },
        {
          setHeader(k, v) {
            s.setHeader(k, v);
          },
          status(code) {
            status = code;
            return this;
          },
          json(value) {
            s.writeHead(status, { "content-type": "application/json" });
            s.end(JSON.stringify(value));
          },
        },
      );
    }

    const format = u.searchParams.get("format"),
      language = u.searchParams.get("language") || "en-ar";
    assert.equal(u.pathname, "/admin/product-imports/template");
    assert.ok(["csv", "xlsx"].includes(format));
    s.setHeader(
      "content-type",
      format === "xlsx"
        ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        : "text/csv; charset=utf-8",
    );
    s.end(await template(format, language));
  });
  await new Promise((ok) => upstream.listen(0, "127.0.0.1", ok));
  const portProbe = createServer();
  await new Promise((ok) => portProbe.listen(0, "127.0.0.1", ok));
  const port = portProbe.address().port;
  await new Promise((ok) => portProbe.close(ok));
  const base = `http://127.0.0.1:${port}`;
  const nextBinary = resolve(root, "apps/dashboard/node_modules/.bin/next");
  const childOptions = {
    cwd: temp,
    env: {
      ...process.env,
      NODE_ENV: "production",
      NODE_OPTIONS: "--max-old-space-size=1536",
      MEDUSA_PUBLISHABLE_KEY: "synthetic-preview-key",
      MERCHANT_DASHBOARD_ORIGIN: base,
      NEXT_TELEMETRY_DISABLED: "1",
      MEDUSA_BACKEND_URL: `http://127.0.0.1:${upstream.address().port}`,
    },
    stdio: ["ignore", "pipe", "pipe"],
  };
  // Production compilation avoids webpack-dev memory growth and exercises the
  // server-action/client manifest used by the deployed renderer.
  child = spawn(nextBinary, ["build", "--webpack"], childOptions);
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (data) => logs.push(String(data)));
  await new Promise((ok, fail) => {
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      fail(Error("Fixture production build timeout"));
    }, 180000);
    child.once("error", (error) => {
      clearTimeout(timer);
      fail(error);
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      code === 0
        ? ok()
        : fail(Error("Fixture production build failed: " + code));
    });
  });
  child = spawn(
    nextBinary,
    ["start", "--hostname", "0.0.0.0", "--port", String(port)],
    childOptions,
  );
  await new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(Error("Next startup timeout")), 90000);
    for (const stream of [child.stdout, child.stderr])
      stream.on("data", (b) => {
        logs.push(String(b));
        if (String(b).includes("Ready in")) {
          clearTimeout(timer);
          ok();
        }
      });
    child.once("exit", (code) => {
      clearTimeout(timer);
      fail(Error("Next exited " + code));
    });
  });
  browser = await launchBrowser();
  const context = await browser.newContext();
  page = await context.newPage();
  page.setDefaultNavigationTimeout(90000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Exercise the actual Next download handler over HTTP, not just its generator.
  const download = "/api/merchant/product-imports/download?template=";
  assert.equal(
    (await context.request.get(base + download + "csv")).status(),
    401,
  );
  assert.equal(calls, 0);
  await context.addCookies([
    { name: "bubbles-merchant", value: "synthetic-ux-token", url: base },
  ]);
  for (const format of ["csv", "xlsx", "tr-csv", "tr-xlsx"]) {
    const response = await context.request.get(base + download + format);
    assert.equal(response.status(), 200, await response.text());
    assert.match(response.headers()["content-disposition"], /attachment;/);
    assert.ok((await response.body()).length > 0);
  }
  assert.equal(
    (await context.request.get(base + download + "csv&template=xlsx")).status(),
    400,
  );
  forceError = true;
  assert.equal(
    (await context.request.get(base + download + "csv")).status(),
    502,
  );
  forceError = false;
  const anonymous = await browser.newContext();
  assert.equal(
    (
      await anonymous.request.post(
        base + "/api/merchant/policy-documents?format=txt",
        {
          headers: { "content-type": "application/octet-stream" },
          data: Buffer.from("private"),
        },
      )
    ).status(),
    401,
  );
  await anonymous.close();
  for (const [query, headers, data, status] of [
    [
      "format=doc",
      { "content-type": "application/octet-stream" },
      Buffer.from("legacy"),
      400,
    ],
    [
      "format=txt&format=pdf",
      { "content-type": "application/octet-stream" },
      Buffer.from("duplicate"),
      400,
    ],
    [
      "format=txt",
      {
        "content-type": "application/octet-stream",
        "sec-fetch-site": "cross-site",
      },
      Buffer.from("cross-site"),
      403,
    ],
    [
      "format=pdf",
      { "content-type": "application/octet-stream" },
      Buffer.alloc(2 * 1024 * 1024 + 1),
      413,
    ],
  ])
    assert.equal(
      (
        await context.request.post(
          base + "/api/merchant/policy-documents?" + query,
          { headers: { origin: base, ...headers }, data },
        )
      ).status(),
      status,
    );
  for (const locale of previewOnly ? [] : ["en", "ar", "tr"]) {
    await rm(resolve(temp, "saved.json"), { force: true });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(base + "/" + locale);
    await page.getByRole("searchbox", { name: "Search countries" }).fill("Tür");
    await expect(
      page.getByRole("checkbox", { name: "Saudi Arabia" }),
    ).toHaveCount(0);
    await page.getByRole("checkbox", { name: "Türkiye" }).check();
    await expect(page.locator("input[name=countries]")).toHaveValue("tr");
    await page.getByRole("searchbox", { name: "Search countries" }).fill("");
    await expect(
      page.getByRole("checkbox", { name: "Saudi Arabia" }),
    ).toBeDisabled();
    const reviewStarterText = async () => {
      await expect(
        page.locator(
          '.m-guided-content > .m-product-fields > button[aria-haspopup="dialog"]',
        ),
      ).toBeEnabled();
      const review = page.locator(".m-starter-review");
      await expect(review.locator("[data-starter-field]")).toHaveCount(3);
      await review.locator("summary").click();
      await expect(
        review.locator('[data-starter-field="privacy_en"]'),
      ).toHaveCount(0);
      await page
        .locator('[name="why_body_en"]')
        .fill("My own updated description");
      await expect(
        review.locator('[data-starter-field="why_body_en"]'),
      ).toHaveCount(0);
      await review
        .locator('[data-starter-field="footer_note_en"] button')
        .click();
      await expect(page.locator('[name="footer_note_en"]')).toHaveValue("");
      await expect(page.locator('[name="footer_note_en"]')).toBeFocused();
      await review
        .locator('[data-starter-field="products_body_ar"] button')
        .click();
      await expect(page.locator('[name="products_body_ar"]')).toHaveValue(
        contentDefaults.products_body_ar,
      );
      await expect(review).toHaveCount(0);
      await expect(page.locator('[name="why_body_en"]')).toHaveValue(
        "My own updated description",
      );
      await expect(page.locator('[name="about_body_en"]')).toHaveValue(
        "Our own merchant story",
      );
      await expect(page.locator('[name="privacy_en"]')).toHaveValue(
        "Development template",
      );
      await assert.rejects(readFile(resolve(temp, "saved.json")), {
        code: "ENOENT",
      });
    };
    await reviewStarterText();
    if (locale === "en") {
      await page.reload();
      await expect(page.locator('[name="footer_note_en"]')).toHaveValue(
        "Development template",
      );
      // Reload without save restores the old stored fixture; no implicit cleanup.
      await page.getByRole("searchbox", { name: "Search countries" }).fill("");
      await reviewStarterText();
    }
    await expect(page.locator(".m-editor-map a")).toHaveCount(9);
    await expect(page.locator(".m-editor-diagram")).toHaveCount(0);
    await expect(page.locator(".m-content-section")).toHaveCount(9);
    // Every native content key stays in the single form exactly once.
    const formNames = await page
      .locator(".m-guided-content [name]")
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("name")));
    for (const key of Object.keys(contentDefaults))
      assert.equal(
        formNames.filter((name) => name === key).length,
        1,
        "Missing/duplicate field: " + key,
      );
    const guideNames = [
      "navigation-and-sections",
      "hero",
      "products",
      "why-shop-with-us",
      "about-our-products",
      "product-slideshow",
      "about-page",
      "footer",
      "policies-and-search-description",
    ];
    for (const [index, name] of guideNames.entries()) {
      const section = page.locator(".m-content-section").nth(index);
      const image = section.locator("figure > img");
      await expect(image).toHaveAttribute(
        "src",
        "/content-guides/" + name + ".webp",
      );
      await image.scrollIntoViewIfNeeded();
      await expect
        .poll(() =>
          image.evaluate((img) => img.complete && img.naturalWidth > 0),
        )
        .toBe(true);
    }
    const firstGuide = page.locator(".m-content-section").first();
    const enlarge = firstGuide.locator("figure button");
    await enlarge.click();
    await expect(firstGuide.locator("dialog")).toBeVisible();
    await expect(firstGuide.locator("dialog button")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(firstGuide.locator("dialog")).not.toBeVisible();
    await expect(enlarge).toBeFocused();
    assert.equal(
      await readFile(resolve(temp, "saved.json"), "utf8").catch(() => ""),
      "",
      "Enlarge must not submit form",
    );
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        "page overflow " + locale + " " + width,
      );
      const figureBox = await firstGuide.locator("figure").boundingBox();
      const fieldsBox = await firstGuide
        .locator(".m-content-section-fields")
        .boundingBox();
      if (width < 1100)
        assert.ok(
          fieldsBox.y >= figureBox.y + figureBox.height - 1,
          "Mobile guide must precede fields",
        );
      else
        assert.ok(
          figureBox.x >= fieldsBox.x + fieldsBox.width - 1 ||
            fieldsBox.x >= figureBox.x + figureBox.width - 1,
          "Desktop guide must occupy a separate column beside fields",
        );
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await enlarge.click();
    const zoom = firstGuide.locator(".m-content-guide-zoom");
    assert.ok(
      await zoom.evaluate((el) => el.scrollWidth > el.clientWidth),
      "Mobile enlargement must allow internal horizontal scrolling",
    );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      "Dialog must not overflow page",
    );
    await firstGuide.locator("dialog button").click();
    await expect(enlarge).toBeFocused();
    await page.setViewportSize({ width: 1440, height: 1000 });
    const featured = page
      .locator("fieldset")
      .filter({ has: page.locator("input[name=featured_handles]") });
    for (const title of ["Soap One", "Soap Two", "Soap Three"])
      await featured.getByRole("checkbox", { name: title }).check();
    await expect(
      featured.getByRole("checkbox", { name: "Soap Four" }),
    ).toBeDisabled();
    await expect(page.locator("input[name=featured_handles]")).toHaveValue(
      "soap-1,soap-2,soap-3",
    );
    await page
      .locator("details")
      .filter({ has: page.locator("select[name=slide_1_product]") })
      .locator("summary")
      .first()
      .click();
    await page.locator("select[name=slide_1_product]").selectOption("soap-1");

    await page.locator('.m-editor-map a[href="#content-home_title"]').click();
    assert.match(page.url(), /#content-home_title$/);
    const privacy = page.locator("textarea[name=privacy_en]");
    const importer = page.locator(".m-policy-import").first();
    const original = await privacy.inputValue();
    await importer.locator("input[type=file]").setInputFiles({
      name: "privacy.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(
        "My uploaded privacy policy. <script>not executable</script>",
      ),
    });
    const review = importer.locator(".m-policy-import-review");
    await expect(review.locator("textarea")).toHaveValue(
      "My uploaded privacy policy. <script>not executable</script>",
    );
    await expect(privacy).toHaveValue(original);
    await expect(review.locator("button")).toBeDisabled();
    await review.locator("input[type=checkbox]").check();
    await review.locator("button").click();
    const importedText =
      "My uploaded privacy policy. <script>not executable</script>";
    await expect(privacy).toHaveValue(importedText);
    await expect(privacy).toBeFocused();
    await expect(review).toHaveCount(0);
    assert.equal(
      await page.evaluate(() => Boolean(window.notExecutable)),
      false,
    );
    if (locale === "en") {
      await importer.locator("input[type=file]").setInputFiles({
        name: "policy.docx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        buffer: policyDocx("Reviewed Word policy صابون Çilek"),
      });
      await expect(review.locator("textarea")).toHaveValue(
        "Reviewed Word policy صابون Çilek",
      );
      await expect(privacy).toHaveValue(importedText);
      await importer.locator("button").last().click(); // cancel must not change the field
      await expect(review).toHaveCount(0);
      await expect(privacy).toHaveValue(importedText);
      await importer.locator("input[type=file]").setInputFiles({
        name: "policy.pdf",
        mimeType: "application/pdf",
        buffer: policyPdf("PDF policy to review"),
      });
      await expect(review.locator("textarea")).toHaveValue(
        /PDF policy to review/,
      );
      await review.locator("textarea").fill("My reviewed PDF policy");
      await review.locator("input[type=checkbox]").check();
      await review.locator("button").click();
      await expect(privacy).toHaveValue("My reviewed PDF policy");
      await importer.locator("input[type=file]").setInputFiles({
        name: "broken.docx",
        mimeType: "application/octet-stream",
        buffer: Buffer.from("invalid"),
      });
      await expect(importer.getByRole("alert")).toBeVisible();
      await expect(privacy).toHaveValue("My reviewed PDF policy");
      await importer.locator("button").last().click();
      // Image-only/empty PDF is rejected, not silently imported as an empty policy.
      await importer.locator("input[type=file]").setInputFiles({
        name: "scanned.pdf",
        mimeType: "application/pdf",
        buffer: policyPdf(""),
      });
      await expect(importer.getByRole("alert")).toContainText(
        "No readable text",
      );
      await expect(privacy).toHaveValue("My reviewed PDF policy");
      await importer.locator("button").last().click();
    }
    await page
      .locator("#content-help_title select")
      .last()
      .selectOption("/example.svg");
    await expect(page.locator("input[name=help_image_3]")).toHaveValue(
      "/example.svg",
    );
    await expect(
      page.locator("#content-help_title .m-editor-image-preview").last(),
    ).toHaveAttribute("src", "/example.svg");
    await page.locator("button[value=save]").click();
    await expect(page.locator("button[value=save]")).toBeEnabled();
    await expect
      .poll(async () => {
        try {
          const saved = JSON.parse(
            await readFile(resolve(temp, "saved.json"), "utf8"),
          );
          for (const key of Object.keys(contentDefaults))
            assert.ok(Object.hasOwn(saved, key), "Omitted content key: " + key);
          assert.equal(saved.footer_note_en, "");
          assert.equal(
            saved.products_body_ar,
            contentDefaults.products_body_ar,
          );
          assert.equal(saved.why_body_en, "My own updated description");
          assert.equal(saved.about_body_en, "Our own merchant story");
          assert.equal(saved.slide_1_product, "soap-1");
          assert.equal(saved.featured_handles, "soap-1,soap-2,soap-3");
          return saved.help_image_3;
        } catch {
          return "";
        }
      })
      .toBe("/example.svg");
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      "mobile overflow",
    );
  }
  for (const locale of ["en", "ar", "tr"]) {
    await page.goto(base + "/" + locale);
    await rm(resolve(temp, "saved.json"), { force: true });
    const trigger = page.locator(
      '.m-guided-content > .m-product-fields > button[aria-haspopup="dialog"]',
    );
    await expect(trigger).toBeEnabled();
    const contentLanguage = locale === "ar" ? "ar" : "en";
    await page
      .locator(`[name="home_title_${contentLanguage}"]`)
      .fill("Unsaved rendered heading " + locale);
    await page
      .locator(`[name="privacy_${contentLanguage}"]`)
      .fill("Unsaved policy <script>window.previewInjected=true</script>");
    await expect(
      page.locator(`[name="home_title_${contentLanguage}"]`),
    ).toHaveValue("Unsaved rendered heading " + locale);
    await trigger.click();
    const dialog = page.locator("dialog.m-storefront-preview");
    const frame = page.frameLocator(".m-storefront-preview iframe");
    await expect(frame.locator(".f-intro h1")).toHaveText(
      "Unsaved rendered heading " + locale,
      { timeout: 90000 },
    );
    await expect(
      frame.locator("[data-storefront-draft-preview]"),
    ).toHaveAttribute("inert", "");
    await expect(dialog.locator("iframe")).toHaveAttribute(
      "sandbox",
      "allow-same-origin",
    );
    await dialog.locator("select").nth(2).selectOption("390");
    await expect(dialog.locator("iframe")).toHaveCSS("width", "390px");
    await dialog.locator("select").nth(0).selectOption("privacy");
    await expect(frame.locator("article")).toContainText(
      "Unsaved policy <script>window.previewInjected=true</script>",
    );
    await expect(frame.locator("article script")).toHaveCount(0);
    await dialog.locator("select").nth(0).selectOption("terms");
    await expect(frame.locator("body")).toContainText(
      contentLanguage === "ar"
        ? "لم تتم إضافة نص لهذه السياسة بعد."
        : "No text has been added to this policy yet.",
    );
    await dialog.locator("select").nth(0).selectOption("");
    await expect(frame.locator(".f-intro h1")).toHaveText(
      "Unsaved rendered heading " + locale,
    );
    forcePreviewError = true;
    await dialog.locator(".m-storefront-preview-controls button").click();
    await expect(dialog.getByRole("alert")).toBeVisible();
    forcePreviewError = false;
    await dialog.locator(".m-storefront-preview-controls button").click();
    await expect(frame.locator(".f-intro h1")).toHaveText(
      "Unsaved rendered heading " + locale,
    );
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();
    await expect(
      page.locator(`[name="home_title_${contentLanguage}"]`),
    ).toHaveValue("Unsaved rendered heading " + locale);
    await assert.rejects(readFile(resolve(temp, "saved.json")), {
      code: "ENOENT",
    });
  }
  console.log(
    "PASS shared actual storefront renderer in EN/AR/TR editor: unsaved heading/policy, plain-text XSS, mobile viewport, empty policy, failure/retry, inert sandbox, Escape/focus, no save action. Synthetic backend/session, not native acceptance.",
  );
  for (const locale of previewOnly ? [] : ["en", "ar", "tr"]) {
    await page.goto(base + "/" + locale + "/shipping");
    const create = page.getByTestId("zone-form");
    await create.locator("..").locator("summary").click();
    await expect(create.locator('input[name="countries"]')).toHaveAttribute(
      "type",
      "hidden",
    );
    await create.locator('input[name="name"]').fill("Named countries");
    await create.locator('select[name="set_id"]').selectOption("set_1");
    const options = create.locator('.m-choice-options input[type="checkbox"]');
    await options.nth(0).check();
    const search = create.getByRole("searchbox");
    await search.fill("no matching country");
    await expect(options).toHaveCount(0);
    await expect(create.locator('input[name="countries"]')).toHaveValue("tr");
    await search.fill("");
    await options.nth(1).check();
    await create.locator('input[name="confirm"]').check();
    await rm(resolve(temp, "shipping-saved.json"), { force: true });
    await create.locator('button[type="submit"]').click();
    await expect
      .poll(async () => {
        try {
          return JSON.parse(
            await readFile(resolve(temp, "shipping-saved.json"), "utf8"),
          ).countries;
        } catch {
          return null;
        }
      })
      .toBe("tr,sa");
    const edit = page.getByTestId("zone-edit-form");
    await edit.locator("..").locator("summary").click();
    // Keep a previously saved country visible even if absent from the current list.
    await expect(edit.locator('input[name="countries"]')).toHaveValue("tr,de");
    await expect(edit.locator(".m-choice-options input:checked")).toHaveCount(
      2,
    );
    await edit
      .locator('.m-choice-options input[type="checkbox"]')
      .nth(0)
      .uncheck();
    await edit.locator('input[name="confirm"]').check();
    await edit.locator('button[type="submit"]').click();
    await expect
      .poll(async () => {
        try {
          return JSON.parse(
            await readFile(resolve(temp, "shipping-saved.json"), "utf8"),
          ).countries;
        } catch {
          return null;
        }
      })
      .toBe("de");
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      "shipping mobile overflow",
    );
  }
  if (!previewOnly)
    console.log(
      "PASS shipping named-country creation/editing in EN/AR/TR: search preserves selection, saved coverage retained, actual form submissions, mobile/RTL; synthetic action, not backend acceptance.",
    );
  assert.deepEqual(errors, []);
  if (!previewOnly) {
    await page.goto(base + "/en");
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.locator("#content-home_title").scrollIntoViewIfNeeded();
    await page.locator("#content-home_title").screenshot({
      path: resolve(root, ".local/ui-anatomy/integrated-desktop.png"),
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator("#content-home_title").screenshot({
      path: resolve(root, ".local/ui-anatomy/integrated-mobile.png"),
    });
  }
  console.log(
    previewOnly
      ? "PASS focused rendered preview regression; synthetic authentication/backend, not VPS acceptance."
      : "PASS: exact starter-copy review/apply/keep edits/reload/no-save in EN/AR/TR; actual Next authenticated CSV/XLSX/TR downloads, anonymous/duplicate/error responses; EN/AR/TR country choices, content map, actual TXT/DOCX/PDF extraction through private BFF and bounded workers, review/apply/cancel/no-text/malformed guards, library selection, complete draft submit, nine real artwork files and matching sections, keyboard/Escape focus restoration, mobile enlargement and 320/390/768/1440px responsive layout. Synthetic upstream/auth, not VPS acceptance.",
  );
} catch (error) {
  if (page) {
    console.error(
      "Preview status",
      await page
        .locator(".m-storefront-preview")
        .allTextContents()
        .catch(() => []),
    );
    console.error(
      "Preview frame",
      await page
        .frameLocator(".m-storefront-preview iframe")
        .locator("body")
        .evaluate((body) => ({
          text: body.innerText.slice(0, 900),
          html: body.innerHTML.slice(0, 500),
          hero: body.querySelectorAll(".f-hero").length,
          headings: body.querySelectorAll("h1").length,
        }))
        .catch(() => null),
    );
  }
  console.error(logs.join("").slice(-7000));
  throw error;
} finally {
  await browser?.close();
  child?.kill("SIGTERM");
  if (child && child.exitCode === null)
    await new Promise((ok) => {
      child.once("exit", ok);
      setTimeout(ok, 5000);
    });
  await new Promise((ok) => (upstream ? upstream.close(ok) : ok()));
  await rm(temp, { recursive: true, force: true });
}
