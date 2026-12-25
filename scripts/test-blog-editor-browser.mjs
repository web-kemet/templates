// Isolated Next fixture: real editor + server action, synthetic authenticated admin adapter.
// Does NOT test real login/HTTP authorization or production persistence; no merchant data touched.
import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  copyFile,
  readFile,
  writeFile,
  symlink,
  rm,
} from "node:fs/promises";
import { resolve } from "node:path";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
const root = resolve(import.meta.dirname, "..");
await mkdir(resolve(root, ".local"), { recursive: true });
const temp = await mkdtemp(resolve(root, ".local/blog-browser-"));
let child, browser;
const logs = [];
try {
  await symlink(
    resolve(root, "apps/dashboard/node_modules"),
    resolve(temp, "node_modules"),
    "dir",
  );
  for (const dir of [
    "app/[locale]",
    "app/[locale]/public",
    "components",
    "lib",
  ])
    await mkdir(resolve(temp, dir), { recursive: true });
  for (const path of [
    "components/merchant-blog-editor.tsx",
    "lib/blog-actions.ts",
    "lib/blog-form-state.ts",
  ])
    await copyFile(resolve(root, "apps/dashboard", path), resolve(temp, path));
  await copyFile(
    resolve(root, "apps/dashboard/app/merchant.css"),
    resolve(temp, "app/merchant.css"),
  );
  for (const name of ["blog-journal.tsx", "blog-article.tsx"])
    await copyFile(
      resolve(root, "apps/storefront/components", name),
      resolve(temp, "components", name),
    );
  await copyFile(
    resolve(root, "apps/storefront/app/furni.css"),
    resolve(temp, "app/furni.css"),
  );
  await writeFile(
    resolve(temp, "lib/blog.ts"),
    `export const article={id:'post_public',slug:'public-article',title_en:'Public English',title_ar:'مقال عام',excerpt_en:'Public summary',excerpt_ar:'ملخص عام',body_en:'<script>window.blogXss=true</script>\\n\\nSecond paragraph',body_ar:'نص آمن\\n\\nفقرة ثانية',author_en:'',author_ar:'',cover:'',alt_en:'',alt_ar:'',seo_en:'',seo_ar:'',published_at:'2026-12-01T12:00:00.000Z'};export type BlogPost=typeof article;export async function blogPosts(offset=0,limit=12){return {posts:Array.from({length:13},(_,i)=>({...article,id:'post_'+i,slug:'article-'+i})).slice(offset,offset+limit),count:13}}`,
  );
  await writeFile(
    resolve(temp, "app/[locale]/public/page.tsx"),
    `import '../../furni.css';import {BlogJournal} from '../../../components/blog-journal';import {BlogArticle} from '../../../components/blog-article';import {article} from '../../../lib/blog';export default async function Page({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{page?:string}>}){const {locale:l}=await params;const locale=l==='ar'?'ar':'en';const query=await searchParams;return <main className="f-page" dir={locale==='ar'?'rtl':'ltr'}><h1>Public journal fixture</h1><BlogJournal locale={locale} page={Number(query.page)||1}/><BlogArticle locale={locale} article={article}/></main>}`,
  );
  await writeFile(
    resolve(temp, "package.json"),
    JSON.stringify({
      name: "isolated-blog-editor",
      private: true,
      dependencies: { next: "16.2.11", react: "19.2.4", "react-dom": "19.2.4" },
    }),
  );
  await writeFile(
    resolve(temp, "next.config.mjs"),
    `export default {allowedDevOrigins:['127.0.0.1'],outputFileTracingRoot:${JSON.stringify(root)}}`,
  );
  await writeFile(
    resolve(temp, "lib/medusa-admin.ts"),
    `// Test-only synthetic adapter. Never installed in the application.
export class AdminError extends Error {constructor(public status:number){super('Synthetic error')}}
export async function requireMerchant(locale:string){if(!['en','ar'].includes(locale))throw Error('Invalid locale');}
export async function admin(path:string,body:any){
 await new Promise(resolve=>setTimeout(resolve,200));
 if(body.draft && Object.keys(body.draft).some(k=>!/^(?:slug|cover|(?:title|excerpt|author|seo|body|alt)_(?:en|ar))$/.test(k)))throw new AdminError(400);
 if(body.draft?.title_en==='CONFLICT')throw new AdminError(409);
 if(body.operation!=='save'&&!body.confirm)throw new AdminError(400);
 const prior={slug:'sample',title_en:'Saved English',title_ar:'نص محفوظ',body_en:'Saved body',body_ar:'مقال محفوظ',excerpt_en:'Summary',excerpt_ar:'ملخص',cover:'',alt_en:'',alt_ar:'',author_en:'',author_ar:'',seo_en:'',seo_ar:''};
 return {post:{id:'post_test',draft:body.operation==='unpublish'?prior:body.draft,revision:'b'.repeat(64),published:body.operation==='publish'?body.draft:null}};
}`,
  );
  const theme = (
    await readFile(resolve(root, "packages/ui/src/styles/globals.css"), "utf8")
  ).match(/@theme \{([\s\S]*?)\n\}/)[1];
  await writeFile(
    resolve(temp, "app/layout.tsx"),
    `import './merchant.css';export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><head><title>Isolated blog editor check</title></head><body style={{margin:0,fontFamily:'Arial',background:'#FCFDFD',color:'#123C42'}}><style>{${JSON.stringify(":root{" + theme + "}*{box-sizing:border-box}fieldset{min-width:0}main{padding:16px;max-width:1000px;margin:auto}input,textarea{max-width:100%}button{cursor:pointer}")}}</style>{children}</body></html>}`,
  );
  await writeFile(
    resolve(temp, "components/hydrated.tsx"),
    `"use client";import {useEffect} from 'react';export function Hydrated(){useEffect(()=>{document.documentElement.dataset.hydrated='true';},[]);return null;}`,
  );
  await writeFile(
    resolve(temp, "app/[locale]/page.tsx"),
    `import {Hydrated} from '../../components/hydrated';import {MerchantBlogEditor} from '../../components/merchant-blog-editor';export default async function Page({params}:{params:Promise<{locale:string}>}){const {locale:l}=await params;const locale=l==='ar'?'ar':'en';const values={slug:'sample',title_en:'Saved English',title_ar:'نص محفوظ',body_en:'Saved body',body_ar:'مقال محفوظ',excerpt_en:'Summary',excerpt_ar:'ملخص',cover:'',alt_en:'',alt_ar:'',author_en:'',author_ar:'',seo_en:'',seo_ar:''};return <main className="m-main m-workspace" dir={locale==='ar'?'rtl':'ltr'}><Hydrated/><h1>{locale==='ar'?'تحرير المقال':'Edit article'}</h1><MerchantBlogEditor id="post_test" locale={locale} initial={{values,savedValues:values,revision:'a'.repeat(64),publishedSlug:null}}/></main>}`,
  );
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
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  await new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(Error("Next startup timeout")), 60000);
    const collect = (chunk) => {
      const text = chunk.toString();
      logs.push(text);
      if (text.includes("Ready in")) {
        clearTimeout(timer);
        ok();
      }
    };
    child.stdout.on("data", collect);
    child.stderr.on("data", collect);
    child.once("exit", (code) => {
      clearTimeout(timer);
      fail(Error("Next exited " + code));
    });
  });
  browser = await launchBrowser();
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("dialog", (dialog) => dialog.accept());
  for (const locale of ["en", "ar"]) {
    await page.goto(`http://127.0.0.1:${port}/${locale}`);
    await page.waitForFunction(
      () => document.documentElement.dataset.hydrated === "true",
    );
    const save = page.locator("button[value=save]"),
      publish = page.locator("button[value=publish]"),
      unpublish = page.locator("button[value=unpublish]");
    await expect(unpublish).toBeDisabled();
    await page.locator("[name=title_en]").fill("Edited English");
    await page
      .locator("[name=body_en]")
      .fill('<img src=x onerror="window.blogXss=true">\n\nEdited body');
    await page.locator("button[type=button]").click();
    await expect(page.locator("article")).toContainText(
      locale === "en" ? "Edited English" : "نص محفوظ",
    );
    assert.equal(await page.locator("article img").count(), 0);
    assert.equal(await page.evaluate(() => window.blogXss), undefined);
    await save.click();
    await expect(page.locator("[name=title_en]")).toBeDisabled();
    await expect(page.locator(".m-notice")).toContainText(
      locale === "en" ? "Draft saved" : "تم حفظ المسودة",
    );
    await expect(page.locator("[name=title_en]")).toHaveValue("Edited English");
    await publish.click();
    await expect(page.locator("main").getByRole("alert")).toBeVisible();
    await expect(unpublish).toBeDisabled();
    await page.locator("[name=confirm]").check();
    await publish.click();
    await expect(unpublish).toBeEnabled();
    await page.locator("[name=title_en]").fill("Unsaved retained");
    await page.locator("[name=slug]").fill("invalid slug kept locally");
    await page.locator("[name=confirm]").check();
    await unpublish.click();
    await expect(page.locator(".m-notice")).toContainText(
      locale === "en" ? "Article removed" : "أُخفي المقال",
    );
    await expect(save).toBeEnabled();
    await expect(unpublish).toBeDisabled();
    await expect(page.locator("[name=title_en]")).toHaveValue(
      "Unsaved retained",
    );
    await expect(page.locator("[name=slug]")).toHaveValue(
      "invalid slug kept locally",
    );
    await page.locator("[name=slug]").fill("sample");
    await page.locator("[name=title_en]").fill("CONFLICT");
    await save.click();
    await expect(page.locator("main").getByRole("alert")).toBeVisible();
    await expect(page.locator("[name=title_en]")).toHaveValue("CONFLICT");
    assert.equal(
      await page.locator("main").getAttribute("dir"),
      locale === "ar" ? "rtl" : "ltr",
    );
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        `${locale} overflow at ${width}`,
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
      path: resolve(root, `.local/blog-editor-${locale}.png`),
      fullPage: true,
    });
  }
  for (const locale of ["en", "ar"]) {
    await page.goto(`http://127.0.0.1:${port}/${locale}/public`);
    await expect(page.locator(".f-journal article")).toHaveCount(12);
    await expect(page.locator(".f-article-body p")).toHaveCount(2);
    assert.equal(await page.locator(".f-article-body script").count(), 0);
    assert.equal(await page.evaluate(() => window.blogXss), undefined);
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      );
    }
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      axe.violations.map((v) => v.id),
      [],
    );
    await page.screenshot({
      path: resolve(root, `.local/blog-public-${locale}.png`),
      fullPage: true,
    });
    await page.locator(".f-blog-pagination a").click();
    await expect(page.locator(".f-journal article")).toHaveCount(1);
  }
  const noJsContext = await browser.newContext({ javaScriptEnabled: false });
  const noJs = await noJsContext.newPage();
  await noJs.goto(`http://127.0.0.1:${port}/en`);
  await noJs.locator("[name=title_en]").fill("No JavaScript edit");
  await noJs.locator("button[value=save]").click();
  await expect(noJs.locator(".m-notice")).toContainText("Draft saved");
  await expect(noJs.locator("[name=title_en]")).toHaveValue(
    "No JavaScript edit",
  );
  await noJsContext.close();
  assert.deepEqual(errors, []);
  console.log(
    "PASS real editor/action and public components with synthetic admin/data: EN/AR populated edit, text preview/XSS escaping, save, confirmation, publish/unpublish, unsaved values, conflict, 320–1440px, RTL, axe, browser errors, populated public pagination/escaped paragraphs, no-JavaScript save. Real auth/deployment not tested.",
  );
} finally {
  if (browser) await browser.close();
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
  await writeFile(
    resolve(root, ".local/blog-editor-browser.log"),
    logs.join(""),
  );
  await rm(temp, { recursive: true, force: true });
}
