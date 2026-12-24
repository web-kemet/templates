// Isolated Next fixture with real component/server actions, synthetic authenticated adapter only.
import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  copyFile,
  writeFile,
  readFile,
  symlink,
  rm,
} from "node:fs/promises";
import { resolve } from "node:path";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { createServer as createHttpServer } from "node:http";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const root = resolve(import.meta.dirname, "..");
await mkdir(resolve(root, ".local"), { recursive: true });
const temp = await mkdtemp(resolve(root, ".local/import-browser-"));
let child, browser, reportBackend;
let reportCalls = 0;
let catalogMode = "ok",
  catalogCalls = 0;
const logs = [];
try {
  await symlink(
    resolve(root, "apps/dashboard/node_modules"),
    resolve(temp, "node_modules"),
    "dir",
  );
  for (const d of ["app/[locale]/products/import", "components", "lib"])
    await mkdir(resolve(temp, d), { recursive: true });
  for (const p of [
    "components/merchant-import.tsx",
    "components/merchant-catalog-export.tsx",
    "components/merchant-analytics.tsx",
    "components/merchant-submit.tsx",
    "lib/import-actions.ts",
    "lib/report-actions.ts",
    "components/merchant-product-form.tsx",
    "lib/merchant-validation.ts",
    "app/merchant.css",
  ])
    await copyFile(resolve(root, "apps/dashboard", p), resolve(temp, p));
  await writeFile(
    resolve(temp, "package.json"),
    JSON.stringify({
      name: "isolated-import-browser",
      private: true,
      dependencies: { next: "16.2.11", react: "19.2.4", "react-dom": "19.2.4" },
    }),
  );
  await writeFile(
    resolve(temp, "next.config.mjs"),
    `export default {serverExternalPackages:['@js-temporal/polyfill','jsbi'],allowedDevOrigins:['127.0.0.1'],outputFileTracingRoot:${JSON.stringify(root)}}`,
  );
  const theme = (
    await readFile(resolve(root, "packages/ui/src/styles/globals.css"), "utf8")
  ).match(/@theme \{([\s\S]*?)\n\}/)[1];
  await writeFile(
    resolve(temp, "app/layout.tsx"),
    `import './merchant.css';export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><head><title>Import fixture</title></head><body style={{margin:0,fontFamily:'Arial',background:'#FCFDFD',color:'#123C42'}}><style>{${JSON.stringify(":root{" + theme + "}*{box-sizing:border-box}main{padding:16px;max-width:1100px;margin:auto;min-width:0}input{max-width:100%}table{border-collapse:collapse}td,th{padding:8px;border:1px solid #557479}label{display:block}")}}</style>{children}</body></html>}`,
  );
  await writeFile(
    resolve(temp, "lib/medusa-admin.ts"),
    `import {readFile,writeFile} from 'node:fs/promises';const statePath=process.cwd()+'/state.txt';export async function fixtureState(){try{return await readFile(statePath,'utf8');}catch{return 'preview';}}export async function defaultCurrency(){return 'usd';}export async function requireMerchant(locale:string){if(!['en','ar'].includes(locale))throw Error('Locale');}export async function admin(path:string,body:any){if(path.startsWith('/merchant-report-jobs')){const p=process.cwd()+'/report-state.txt';if(body){if(body.dataset)await writeFile(process.cwd()+'/report-dataset.txt',body.dataset);await writeFile(p,body.operation==='cancel'?'canceled':'queued');return {job:{id:'rpt_'+'c'.repeat(32)}};}let state='queued',dataset='accounting';try{state=await readFile(p,'utf8');}catch{}try{dataset=await readFile(process.cwd()+'/report-dataset.txt','utf8');}catch{}return {jobs:[{id:'rpt_'+'c'.repeat(32),state,created_at:'2026-12-09T00:00:00Z',expires_at:'2099-01-01T00:00:00Z',snapshot_at:state==='complete'?'2026-12-09T00:01:00Z':null,row_count:state==='complete'?2:null,filters:{dataset,format:'csv',timezone:'Europe/Istanbul',from:'2026-12-01',to:'2026-12-09'}}]};}if(path==='/product-imports'){if(body.content!==Buffer.from('fixture').toString('base64'))throw Error('File');await writeFile(statePath,'preview');return {job:{id:'imp_'+'a'.repeat(32)}};}if(body.operation==='confirm'&&(!body.confirm||body.preview_hash!=='b'.repeat(64)))throw Error('Confirmation');await writeFile(statePath,body.operation==='confirm'?'queued':'canceled');const id=path.split('/').pop();return {job:{id}};}`,
  );
  await writeFile(
    resolve(temp, "app/[locale]/products/import/page.tsx"),
    `import {fixtureState} from '../../../../lib/medusa-admin';import {MerchantImport} from '../../../../components/merchant-import';export default async function Page({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{id?:string;error?:string}>}){const {locale:l}=await params;const q=await searchParams;const locale=l==='ar'?'ar':'en';const id='imp_'+'a'.repeat(32);const row={line:2,title_tr:'Çilek sabunu ıİşğçöü',description_tr:'Türkçe açıklama',handle:'sample-soap',title_en:'<img src=x onerror="window.importXss=true">',title_ar:'صابون تجريبي',description_en:'Merchant description',description_ar:'وصف آمن',option_name:'Size',option_value:'100 g',sku:'SKU-100',currency_code:'usd',price:'7.50',stock_quantity:'3',category_ids:'',collection_id:'',errors:[]};return <main className="m-main m-workspace" dir={locale==='ar'?'rtl':'ltr'}><MerchantImport locale={locale} error={q.error} jobs={[]} job={q.id?{id,state:await fixtureState(),preview_hash:'b'.repeat(64),created_at:'2026-12-01T00:00:00Z',expires_at:'2026-12-02T00:00:00Z',setup:{location_name:'Single shipping point'},product_count:1,rows:[row],items:[]}:undefined}/></main>}`,
  );
  await mkdir(resolve(temp, "app/[locale]/source"), { recursive: true });
  await writeFile(
    resolve(temp, "lib/merchant-actions.ts"),
    `"use server";export async function createProduct(f:FormData){}export async function updateProduct(f:FormData){}export async function productStatus(f:FormData){}export async function deleteProduct(f:FormData){}`,
  );
  await writeFile(
    resolve(temp, "app/[locale]/source/page.tsx"),
    `import {ProductForm,ProductLifecycle} from '../../../components/merchant-product-form';export default async function Page({params}:{params:Promise<{locale:string}>}){const {locale:l}=await params;const locale=l==='ar'?'ar':'en';const product={id:'prod_turkish',title:'Çilek sabunu',handle:'source-test',description:'Türkçe açıklama',metadata:{title_tr:'Çilek sabunu',description_tr:'Türkçe açıklama',title_ar:'',title_en:'',bulk_import_language:'tr'},status:'draft',options:[],variants:[],images:[]};return <main className="m-main m-workspace" dir={locale==='ar'?'rtl':'ltr'}><h1>Turkish source fixture</h1><ProductForm locale={locale} product={product}/><ProductLifecycle locale={locale} product={product}/></main>}`,
  );
  await mkdir(resolve(temp, "app/[locale]/reports"), { recursive: true });
  await mkdir(resolve(temp, "app/api/merchant/reports"), { recursive: true });
  await mkdir(resolve(temp, "app/[locale]/reports/jobs"), { recursive: true });
  await copyFile(
    resolve(root, "apps/dashboard/app/[locale]/reports/jobs/page.tsx"),
    resolve(temp, "app/[locale]/reports/jobs/page.tsx"),
  );
  await copyFile(
    resolve(root, "apps/dashboard/app/[locale]/reports/page.tsx"),
    resolve(temp, "app/[locale]/reports/page.tsx"),
  );
  await copyFile(
    resolve(root, "apps/dashboard/app/api/merchant/reports/route.ts"),
    resolve(temp, "app/api/merchant/reports/route.ts"),
  );
  await writeFile(
    resolve(temp, "components/merchant-shell.tsx"),
    `export function MerchantShell({children,locale}:{children:React.ReactNode;locale:string;active:string}){return <main dir={locale==='ar'?'rtl':'ltr'}>{children}</main>}`,
  );
  await mkdir(resolve(temp, "app/api/merchant/products/export"), {
    recursive: true,
  });
  await copyFile(
    resolve(root, "apps/dashboard/app/api/merchant/products/export/route.ts"),
    resolve(temp, "app/api/merchant/products/export/route.ts"),
  );
  await mkdir(resolve(temp, "app/[locale]/catalog-guide"), { recursive: true });
  await writeFile(
    resolve(temp, "app/[locale]/catalog-guide/page.tsx"),
    `import {MerchantCatalogExport} from '../../../components/merchant-catalog-export';export default async function Page({params}){const {locale}=await params;return <main dir={locale==='ar'?'rtl':'ltr'}><MerchantCatalogExport locale={locale}/></main>}`,
  );
  reportBackend = createHttpServer(async (req, res) => {
    if (req.url === "/admin/product-catalog-export") {
      catalogCalls++;
      assert.equal(req.headers.authorization, "Bearer synthetic-report-token");
      if (catalogMode === "error") {
        res.writeHead(422);
        res.end();
        return;
      }
      res.setHeader(
        "Content-Type",
        catalogMode === "wrong-type" ? "text/html" : "text/csv; charset=utf-8",
      );
      res.end(
        catalogMode === "oversized"
          ? "x".repeat(4 * 1024 * 1024 + 1)
          : '\uFEFF"product_id","title"\r\n"prod_one","صابون Çilek"\r\n',
      );
      return;
    }
    reportCalls++;
    assert.equal(req.headers.authorization, "Bearer synthetic-report-token");
    assert.ok(
      req.url.startsWith("/admin/merchant-reports?") ||
        req.url ===
          `/admin/merchant-report-jobs/rpt_${"c".repeat(32)}/download`,
    );
    let movements = req.url.includes("dataset=movements");
    if (req.url.includes("/merchant-report-jobs/")) {
      try {
        movements =
          (await readFile(resolve(temp, "report-dataset.txt"), "utf8")) ===
          "movements";
      } catch {}
    }
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${movements ? "payment-movements-v1" : "order-accounting-v1"}.csv"`,
    );
    res.setHeader("Content-Type", "text/csv");
    res.end("currency,paid_total\\r\\nusd,10.25");
  });
  await new Promise((ok) => reportBackend.listen(0, "127.0.0.1", ok));
  const probe = createServer();
  await new Promise((ok) => probe.listen(0, "127.0.0.1", ok));
  const port = probe.address().port;
  await new Promise((ok) => probe.close(ok));
  child = spawn(
    resolve(root, "apps/dashboard/node_modules/.bin/next"),
    ["dev", "--webpack", "--hostname", "0.0.0.0", "--port", String(port)],
    {
      cwd: temp,
      env: {
        ...process.env,
        NODE_ENV: "development",
        NEXT_TELEMETRY_DISABLED: "1",
        MEDUSA_BACKEND_URL: `http://127.0.0.1:${reportBackend.address().port}`,
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  await new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(Error("Next timeout")), 60000);
    for (const s of [child.stdout, child.stderr])
      s.on("data", (chunk) => {
        logs.push(chunk.toString());
        if (chunk.toString().includes("Ready in")) {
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
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) =>
    errors.push({ message: e.message, stack: e.stack, url: page.url() }),
  );
  for (const locale of ["en", "ar"]) {
    const url = `http://127.0.0.1:${port}/${locale}/products/import`;
    await page.goto(url);
    await page.locator("[name=file]").setInputFiles({
      name: "products.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("fixture"),
    });
    await page
      .getByRole("button", {
        name: locale === "en" ? "Validate and preview" : "التحقق والمعاينة",
        exact: true,
      })
      .click();
    await expect(page).toHaveURL(/id=imp_/);
    await expect(page.locator("table tbody tr")).toHaveCount(1);
    await expect(page.locator("table")).toContainText("Çilek sabunu ıİşğçöü");
    await expect(page.locator('a[href*="template=tr-xlsx"]')).toBeVisible();
    assert.equal(await page.locator("table img").count(), 0);
    assert.equal(await page.evaluate(() => window.importXss), undefined);
    assert.equal(
      await page.locator("main").getAttribute("dir"),
      locale === "ar" ? "rtl" : "ltr",
    );
    const confirm = page.getByRole("button", {
      name:
        locale === "en"
          ? "Confirm and queue import"
          : "تأكيد وإضافة الاستيراد لقائمة الانتظار",
      exact: true,
    });
    await confirm.click();
    assert.equal(await page.locator("[name=confirm]").isChecked(), false);
    await page.locator("[name=confirm]").check();
    await confirm.click();
    await expect(page).not.toHaveURL(/error=/);
    await expect(confirm).toHaveCount(0);
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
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
    await page.screenshot({
      path: resolve(root, `.local/import-browser-${locale}.png`),
      fullPage: true,
    });
  }
  for (const locale of ["en", "ar"]) {
    await page.goto(`http://127.0.0.1:${port}/${locale}/source`);
    await expect(page.locator("[name=title_ar]")).toHaveValue("");
    await expect(page.locator("[name=title_en]")).toHaveValue("");
    await expect(page.locator("[name=description_ar]")).toHaveValue("");
    await expect(
      page.getByRole("button", {
        name: locale === "en" ? "Publish product" : "نشر المنتج",
        exact: true,
      }),
    ).toHaveCount(0);
    await expect(page.locator("[lang=tr]").first()).toContainText(
      "Çilek sabunu",
    );
  }
  const reportUrl = `http://127.0.0.1:${port}`;
  assert.equal(
    (
      await page.request.get(reportUrl + "/api/merchant/reports?format=csv")
    ).status(),
    401,
  );
  await page.context().addCookies([
    {
      name: "bubbles-merchant",
      value: "synthetic-report-token",
      url: reportUrl,
      httpOnly: true,
    },
  ]);
  assert.equal(
    (
      await page.request.get(
        reportUrl + "/api/merchant/reports?format=csv&format=xlsx",
      )
    ).status(),
    400,
  );
  const exported = await page.request.get(
    reportUrl +
      "/api/merchant/reports?format=csv&from=2026-12-01&to=2026-12-09",
  );
  assert.equal(exported.status(), 200);
  assert.equal(exported.headers()["cache-control"], "private, no-store");
  assert.ok((await exported.text()).includes("10.25"));
  assert.equal(reportCalls, 1);
  for (const locale of ["en", "ar"]) {
    await page.goto(reportUrl + `/${locale}/reports`, {
      waitUntil: "networkidle",
    });
    await expect(page.locator('form[method="get"]')).toBeVisible();
    await page.locator("[name=dataset]").selectOption("movements");
    await page.locator("[name=timezone]").fill("Europe/Istanbul");
    await page.locator("[name=preset]").selectOption("custom");
    await page.locator("[name=from]").fill("2026-12-01");
    await page.locator("[name=to]").fill("2026-12-09");
    await page
      .getByRole("button", {
        name: locale === "en" ? "Review range" : "مراجعة الفترة",
        exact: true,
      })
      .click();
    await expect(page.locator("dl")).toContainText("2026-11-30T21:00:00Z");
    await expect(page.locator('a[href*="format=xlsx"]')).toHaveAttribute(
      "href",
      /preset=custom/,
    );
    await expect(page.locator("input[type=hidden][name=dataset]")).toHaveValue(
      "movements",
    );
    await page.locator("[name=format]").selectOption("csv");
    await page
      .getByRole("button", {
        name:
          locale === "en"
            ? "Generate background report"
            : "إنشاء تقرير في الخلفية",
        exact: true,
      })
      .click();
    await expect(page).toHaveURL(/reports\/jobs\?id=rpt_/);
    await expect(
      page.getByRole("button", {
        name:
          locale === "en" ? "Cancel queued report" : "إلغاء التقرير المنتظر",
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("button", {
        name:
          locale === "en" ? "Cancel queued report" : "إلغاء التقرير المنتظر",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("button", {
        name:
          locale === "en" ? "Cancel queued report" : "إلغاء التقرير المنتظر",
        exact: true,
      }),
    ).toHaveCount(0);
    await expect(page).toHaveURL(reportUrl + `/${locale}/reports/jobs`);
    await expect(
      page.getByText(locale === "en" ? "Canceled" : "ملغى", { exact: true }),
    ).toBeVisible();
    await writeFile(resolve(temp, "report-state.txt"), "complete");
    await page.goto(reportUrl + `/${locale}/reports/jobs`);
    await expect(page.locator('a[href*="?job=rpt_"]')).toBeVisible();
    const privateFile = await page.request.get(
      reportUrl + `/api/merchant/reports?job=rpt_${"c".repeat(32)}`,
    );
    assert.equal(privateFile.status(), 200);
    assert.ok(
      privateFile
        .headers()
        ["content-disposition"].includes("payment-movements-v1.csv"),
    );
    assert.equal(privateFile.headers()["cache-control"], "private, no-store");
    assert.ok((await privateFile.text()).includes("10.25"));
    await page.setViewportSize({ width: 320, height: 900 });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    assert.deepEqual(
      axe.violations.map((v) => v.id),
      [],
    );
  }
  console.log(
    "PASS accounting report EN/AR page, mobile/axe, authenticated private BFF download, rejected anonymous/duplicate filters; synthetic admin/backend, not deployed authentication",
  );
  const nojs = await browser.newContext({ javaScriptEnabled: false });
  const p = await nojs.newPage();
  await p.goto(`http://127.0.0.1:${port}/en/products/import`);
  await p.locator("[name=file]").setInputFiles({
    name: "products.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("fixture"),
  });
  await p
    .getByRole("button", { name: "Validate and preview", exact: true })
    .click();
  await expect(p).toHaveURL(/id=imp_/);
  await p.locator("[name=confirm]").check();
  await p
    .getByRole("button", { name: "Confirm and queue import", exact: true })
    .click();
  await expect(p).not.toHaveURL(/error=/);
  await p.goto(
    `http://127.0.0.1:${port}/en/reports?preset=custom&timezone=Europe%2FIstanbul&from=2026-12-01&to=2026-12-09`,
  );
  await expect(p.locator("dl")).toContainText("2026-11-30T21:00:00Z");
  await expect(p.locator('a[href*="format=xlsx"]')).toBeVisible();
  await p
    .getByRole("button", { name: "Generate background report", exact: true })
    .click();
  await expect(p).toHaveURL(/reports\/jobs\?id=rpt_/);
  await expect(
    p.getByRole("button", { name: "Cancel queued report", exact: true }),
  ).toBeVisible();
  await nojs.close();
  for (const locale of ["en", "ar", "tr"]) {
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(reportUrl + `/${locale}/catalog-guide`, {
        timeout: 60000,
        waitUntil: "networkidle",
      });
      await expect(
        page.locator('a[href="/api/merchant/products/export"]'),
      ).toBeVisible();
      await page.locator("summary").click();
      await expect(page.locator("details[open]")).toBeVisible();
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        `${locale} ${width}px export guide overflow`,
      );
    }
  }
  const catalogUrl = reportUrl + "/api/merchant/products/export";
  const anonymous = await browser.newContext();
  assert.equal((await anonymous.request.get(catalogUrl)).status(), 401);
  await anonymous.close();
  const beforeCatalog = catalogCalls;
  assert.equal(
    (await page.request.get(catalogUrl + "?limit=1&limit=2")).status(),
    400,
  );
  assert.equal(catalogCalls, beforeCatalog);
  const catalogResponse = await page.request.get(catalogUrl);
  assert.equal(catalogResponse.status(), 200);
  assert.equal(catalogResponse.headers()["cache-control"], "private, no-store");
  assert.equal(catalogResponse.headers()["x-content-type-options"], "nosniff");
  assert.match(
    catalogResponse.headers()["content-disposition"],
    /product-catalog-report-v1.csv/,
  );
  assert.ok((await catalogResponse.text()).includes("صابون Çilek"));
  for (const [mode, status] of [
    ["error", 422],
    ["wrong-type", 503],
    ["oversized", 503],
  ]) {
    catalogMode = mode;
    assert.equal((await page.request.get(catalogUrl)).status(), status);
  }
  console.log(
    "PASS catalog export actual Next BFF: private authenticated UTF-8 download; anonymous, filters, upstream failure, unexpected content and oversized responses rejected. Synthetic upstream only.",
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS bulk import real component/actions with synthetic admin: EN/AR upload -> populated preview -> explicit confirmation, escaped text, 320–1440px/RTL/axe and no-JavaScript path. Not real login/deployment acceptance.",
  );
} finally {
  if (browser) await browser.close();
  if (reportBackend) await new Promise((ok) => reportBackend.close(ok));
  if (child && child.exitCode === null) {
    child.kill("SIGTERM");
    await new Promise((ok) => {
      child.once("exit", ok);
      setTimeout(() => {
        child.kill("SIGKILL");
        ok();
      }, 5000).unref();
    });
  }
  await writeFile(resolve(root, ".local/import-browser.log"), logs.join(""));
  await rm(temp, { recursive: true, force: true });
}
