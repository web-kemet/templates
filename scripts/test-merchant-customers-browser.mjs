// Actual customer pages/components, synthetic authenticated admin adapter; NOT deployed login acceptance.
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
import { expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { launchBrowser } from "./browser.mjs";
import dashboardConfig from "../apps/dashboard/next.config.ts";
const root = resolve(import.meta.dirname, "..");
await mkdir(resolve(root, ".local"), { recursive: true });
const temp = await mkdtemp(resolve(root, ".local/customer-browser-"));
let child, browser;
const logs = [];
try {
  await symlink(
    resolve(root, "apps/dashboard/node_modules"),
    resolve(temp, "node_modules"),
    "dir",
  );
  for (const d of ["app/[locale]/customers/[id]/edit", "components", "lib"])
    await mkdir(resolve(temp, d), { recursive: true });
  for (const file of [
    "app/merchant.css",
    "app/[locale]/customers/page.tsx",
    "app/[locale]/customers/[id]/page.tsx",
    "components/merchant-customers.tsx",
    "components/merchant-list-feedback.tsx",
    "lib/customer-types.ts",
    "lib/customer-editor-actions.ts",
    "lib/customer-form-state.ts",
    "components/customer-editor-form.tsx",
    "components/merchant-resource-recovery.tsx",
    "app/[locale]/customers/[id]/edit/page.tsx",
  ])
    await copyFile(resolve(root, "apps/dashboard", file), resolve(temp, file));
  await writeFile(
    resolve(temp, "package.json"),
    JSON.stringify({
      name: "isolated-customer-browser",
      private: true,
      dependencies: { next: "16.2.11", react: "19.2.4", "react-dom": "19.2.4" },
    }),
  );
  await writeFile(
    resolve(temp, "next.config.mjs"),
    `export default {allowedDevOrigins:['127.0.0.1'],outputFileTracingRoot:${JSON.stringify(root)},transpilePackages:['@bubbles/locale'],async headers(){return ${JSON.stringify(await dashboardConfig.headers())}}}`,
  );
  const theme = (
    await readFile(resolve(root, "packages/ui/src/styles/globals.css"), "utf8")
  ).match(/@theme \{([\s\S]*?)\n\}/)[1];
  await writeFile(
    resolve(temp, "app/layout.tsx"),
    `import './merchant.css';export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><head><title>Customer fixture</title></head><body style={{margin:0,fontFamily:'Arial',background:'#FCFDFD',color:'#123C42'}}><style>{${JSON.stringify(":root{" + theme + "}*{box-sizing:border-box}input,select{max-width:100%}")}}</style>{children}</body></html>}`,
  );
  await writeFile(
    resolve(temp, "components/merchant-shell.tsx"),
    `export function MerchantShell({children,locale}:{children:React.ReactNode;locale:string;active:string}){return <main className="m-main" lang={locale} dir={locale==='ar'?'rtl':'ltr'}>{children}</main>}`,
  );
  const c = {
    id: "cus_customerFixture",
    first_name: 'ÇİLEK ıİşğçöü <img src=x onerror="window.customerXss=true">',
    last_name: "عميل تجريبي",
    company_name: "Company " + "X".repeat(190),
    email: "merchant-fixture@example.test",
    phone: "+90 555 000 0000",
    has_account: true,
    created_at: "2026-12-09T01:00:00Z",
    updated_at: "2026-12-09T02:00:00Z",
    display_shortened: true,
    metadata: { secret: "NEVER_RENDER_CUSTOMER_METADATA" },
  };
  const address = {
    id: "cuaddr_fixture",
    address_name: "Fixture address",
    first_name: "Synthetic",
    last_name: "Fixture",
    company: "Company",
    address_1: "Long address " + "X".repeat(290),
    address_2: null,
    city: "Istanbul",
    province: "Istanbul",
    postal_code: "34000",
    country_code: "tr",
    phone: "+90 555 000 0000",
    is_default_shipping: true,
    is_default_billing: false,
    display_shortened: false,
  };
  const order = {
    id: "order_customerFixture",
    display_id: 42,
    status: "pending",
    created_at: "2026-12-09T01:00:00Z",
    currency_code: "usd",
    accounting: {
      current_order_total: "9007199254740993.00000000000000000001",
      paid_total: "0",
      refunded_total: "0",
    },
  };
  await writeFile(
    resolve(temp, "lib/medusa-admin.ts"),
    `import {cookies} from "next/headers";import {existsSync,readFileSync,writeFileSync} from "node:fs";const fixtureState=${JSON.stringify(resolve(temp, "customer-state.json"))};export class AdminError extends Error {constructor(public status:number){super("Synthetic rejection");}}const c=${JSON.stringify(c)},address=${JSON.stringify(address)},order=${JSON.stringify(order)};let revision=1;let addresses=[{...address,address_1:'Fixture street',can_edit:true}];export async function requireMerchant(locale:string){if(!['en','ar','tr'].includes(locale))throw Error('Locale');return {id:'user_synthetic'};}export async function admin(path:string,body?:any):Promise<any>{if(existsSync(fixtureState)){const saved=JSON.parse(readFileSync(fixtureState,'utf8'));Object.assign(c,saved.c);revision=saved.revision;addresses=saved.addresses;}if(path==='/merchant-customers/'+c.id+'/edit'){if(body){const mode=(await cookies()).get('fixture-customer-save')?.value;if(mode==='slow')await new Promise(resolve=>setTimeout(resolve,1200));if(mode==='uncertain')throw Error('Lost response');if(mode==='invalid')throw new AdminError(422);if(body.revision!==String(revision).padStart(64,'0')||body.confirm!==true)throw new AdminError(409);if(body.operation==='profile'){for(const key of ['first_name','last_name','company_name','phone'])c[key]=body[key];}else if(body.operation==='address_create'){addresses.push({...body,id:'cuaddr_created',can_edit:true});}else if(body.operation==='address_update'){const target=addresses.find(a=>a.id===body.address_id);if(!target)throw Error();Object.assign(target,body);}else if(body.operation==='address_delete'){if(body.confirm_address_id!==body.address_id)throw Error();addresses=addresses.filter(a=>a.id!==body.address_id);}else throw Error();revision++;writeFileSync(fixtureState,JSON.stringify({c,revision,addresses}));return {id:c.id};}if((await cookies()).get('fixture-customer-read')?.value==='fail')throw Error('Unavailable');return {revision:String(revision).padStart(64,'0'),address_limit:100,customer:{...c,can_edit:true},addresses,countries:['tr','sa','us']};}const u=new URL('http://fixture.test'+path);if(u.pathname==='/merchant-customers'){const q=u.searchParams.get('q')||'',account=u.searchParams.get('account')||'all',offset=Number(u.searchParams.get('offset')||0);if(q==='fail')throw Error('Unavailable');return {customers:q==='empty'?[]:[{...c,id:offset?'cus_secondFixture':c.id,has_account:account!=='guest'}],count:q==='empty'?0:26,offset,limit:25,filters:{q,account,offset}};}if(u.pathname==='/merchant-customers/'+c.id)return {customer:c,addresses:{items:[address],count:26,offset:Number(u.searchParams.get('address_offset')||0),limit:25},orders:{items:[order,{...order,id:'order_unknownAccounting',display_id:43,accounting:null}],count:21,offset:Number(u.searchParams.get('order_offset')||0),limit:20}};throw Error('Unavailable');}`,
  );
  const probe = createServer();
  await new Promise((ok) => probe.listen(0, "127.0.0.1", ok));
  const port = probe.address().port;
  await new Promise((ok) => probe.close(ok));
  await new Promise((ok, fail) => {
    const build = spawn(
      resolve(root, "apps/dashboard/node_modules/.bin/next"),
      ["build", "--webpack"],
      {
        cwd: temp,
        env: {
          ...process.env,
          NODE_ENV: "production",
          NEXT_TELEMETRY_DISABLED: "1",
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    const timeout = setTimeout(() => {
      build.kill("SIGKILL");
      fail(Error("Fixture production build deadline"));
    }, 120000);
    for (const stream of [build.stdout, build.stderr])
      stream.on("data", (chunk) => logs.push(chunk.toString()));
    build.once("error", (error) => {
      clearTimeout(timeout);
      fail(error);
    });
    build.once("exit", (code) => {
      clearTimeout(timeout);
      code === 0
        ? ok()
        : fail(Error("Fixture build failed: " + logs.join("").slice(-3000)));
    });
  });
  child = spawn(
    resolve(root, "apps/dashboard/node_modules/.bin/next"),
    ["start", "--hostname", "0.0.0.0", "--port", String(port)],
    {
      cwd: temp,
      env: {
        ...process.env,
        NODE_ENV: "production",
        NEXT_TELEMETRY_DISABLED: "1",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  await new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(Error("Next timeout")), 60000);
    for (const stream of [child.stdout, child.stderr])
      stream.on("data", (chunk) => {
        logs.push(chunk.toString());
        if (chunk.toString().includes("Ready in")) {
          clearTimeout(timer);
          ok();
        }
      });
    child.once("exit", () => {
      clearTimeout(timer);
      fail(Error("Next exited"));
    });
  });
  browser = await launchBrowser();
  const context = await browser.newContext();
  const page = await context.newPage(),
    errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const origin = `http://127.0.0.1:${port}`;
  for (const locale of ["en", "ar"]) {
    const response = await page.goto(`${origin}/${locale}/customers`);
    assert.ok(
      response.headers()["cache-control"].includes("no-store"),
      JSON.stringify(response.headers()),
    );
    assert.equal(response.headers()["referrer-policy"], "no-referrer");
    assert.equal(response.headers()["x-robots-tag"], "noindex, nofollow");
    await expect(page.locator("table tbody tr")).toHaveCount(1);
    await expect(page.locator("table")).toContainText("ÇİLEK ıİşğçöü");
    assert.equal(await page.locator("img").count(), 0);
    await page.locator("[name=q]").fill("ÇİLEK");
    await page.locator("[name=account]").selectOption("guest");
    await page
      .getByRole("button", {
        name: locale === "en" ? "Search" : "بحث",
        exact: true,
      })
      .click();
    await expect(page.locator('a[href*="offset=25"]')).toHaveAttribute(
      "href",
      /account=guest/,
    );
    await page.locator('a[href*="offset=25"]').click();
    assert.equal(new URL(page.url()).searchParams.get("q"), "ÇİLEK");
    await expect(page.locator('a[href*="offset=0"]')).toBeVisible();
    await page.goto(`${origin}/${locale}/customers/cus_customerFixture`);
    await expect(page.locator("table")).toContainText(
      "9007199254740993.00000000000000000001",
    );
    await expect(
      page.getByText(
        locale === "en"
          ? "Accounting unavailable; not zero."
          : "المحاسبة غير متاحة؛ ليست صفرًا.",
        { exact: true },
      ),
    ).toBeVisible();
    await expect(page.locator('a[href*="address_offset=25"]')).toBeVisible();
    await expect(page.locator('a[href*="order_offset=20"]')).toBeVisible();
    assert.ok(
      !(await page.locator("body").innerText()).includes(
        "NEVER_RENDER_CUSTOMER_METADATA",
      ),
    );
    for (const path of [
      `/${locale}/customers`,
      `/${locale}/customers/cus_customerFixture`,
    ]) {
      await page.goto(origin + path);
      for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          true,
          `${locale} ${path} overflow ${width}`,
        );
      }
      const axe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      assert.deepEqual(
        axe.violations.map((v) => ({
          id: v.id,
          targets: v.nodes.map((n) => n.target),
        })),
        [],
      );
    }
    await page.goto(`${origin}/${locale}/customers?q=empty`);
    await expect(page.locator("table")).toHaveCount(0);
    await page.goto(`${origin}/${locale}/customers?q=fail`);
    await expect(page.locator("main [role=alert]")).toBeVisible();
    await page.goto(`${origin}/${locale}/customers/cus_missing`);
    await expect(page.locator("main [role=alert]")).toBeVisible();
    assert.equal(await page.evaluate(() => Boolean(window.customerXss)), false);
  }
  // Production-built real editor page and server action; synthetic adapter only.
  for (const locale of ["en", "ar", "tr"]) {
    await context.addCookies([
      { name: "fixture-customer-read", value: "fail", url: origin },
    ]);
    await page.goto(`${origin}/${locale}/customers/cus_customerFixture/edit`);
    await expect(page.locator("[data-resource-unavailable]")).toBeVisible();
    await expect(page.locator("form")).toHaveCount(0);
    await context.clearCookies({ name: "fixture-customer-read" });
    await page.locator("[data-resource-unavailable] a").click();
    const profile = page
      .locator("form")
      .filter({ has: page.locator("[name=operation][value=profile]") });
    await expect(profile.locator("[name=first_name]")).toBeVisible();
    for (const field of [
      "email",
      "password",
      "has_account",
      "metadata",
      "accepts_marketing",
      "is_default_shipping",
    ])
      await expect(page.locator(`[name=${field}]`)).toHaveCount(0);
    assert.equal(await page.locator("img").count(), 0);
    await expect(profile.locator("[name=email]")).toHaveCount(0);
    const countryChoices = page.locator("[name=country_code]").first();
    await expect(countryChoices.locator("option[value=tr]")).not.toHaveText(
      "TR",
    );
    for (const mode of ["invalid", "uncertain"]) {
      await context.addCookies([
        { name: "fixture-customer-save", value: mode, url: origin },
      ]);
      await profile
        .locator("[name=first_name]")
        .fill(`Retained ${locale} ${mode}`);
      await profile.locator("[name=confirm]").check();
      await profile.locator("button").click();
      await expect(
        profile.locator(
          `[data-customer-notice=${mode === "uncertain" ? "unconfirmed" : "invalid"}]`,
        ),
      ).toBeVisible();
      await expect(profile.locator("[name=first_name]")).toHaveValue(
        `Retained ${locale} ${mode}`,
      );
      await expect(profile.locator("[data-customer-notice]")).toBeFocused();
      await expect(profile.locator("[name=confirm]")).not.toBeChecked();
    }
    await context.clearCookies({ name: "fixture-customer-save" });
    const stale = await context.newPage();
    await stale.goto(page.url());
    await profile.locator("[name=first_name]").fill("Çağrı ıİşğçöü");
    await profile.locator("[name=confirm]").check();
    await context.addCookies([
      { name: "fixture-customer-save", value: "slow", url: origin },
    ]);
    await profile.locator("button").click();
    await expect(profile).toHaveAttribute("aria-busy", "true");
    await expect(profile.locator("[name=first_name]")).toBeDisabled();
    await expect(profile.locator("button")).toBeDisabled();
    await expect(page).toHaveURL(/result=saved/);
    await context.clearCookies({ name: "fixture-customer-save" });
    await expect(page.locator("[name=first_name]").first()).toHaveValue(
      "Çağrı ıİşğçöü",
    );
    const staleForm = stale.locator("form").first();
    await staleForm.locator("[name=first_name]").fill("STALE MUST NOT SAVE");
    await staleForm.locator("[name=confirm]").check();
    await staleForm.locator("button").click();
    await expect(
      staleForm.locator("[data-customer-notice=conflict]"),
    ).toBeVisible();
    await expect(staleForm.locator("[name=first_name]")).toHaveValue(
      "STALE MUST NOT SAVE",
    );
    await expect(staleForm.locator("[data-customer-notice]")).toBeFocused();
    await stale.close();
    const create = page
      .locator("form")
      .filter({ has: page.locator("[name=operation][value=address_create]") });
    await create.locator("[name=first_name]").fill("Yeni müşteri");
    await expect(page.locator("[data-customer-saved]")).toHaveCount(0);
    await create.locator("[name=address_1]").fill("İstiklal Caddesi");
    await create.locator("[name=city]").fill("İstanbul");
    await create.locator("[name=country_code]").selectOption("tr");
    await context.addCookies([
      { name: "fixture-customer-save", value: "uncertain", url: origin },
    ]);
    await create.locator("[name=confirm]").check();
    await create.locator("button").click();
    await expect(
      create.locator("[data-customer-notice=unconfirmed]"),
    ).toBeVisible();
    await expect(create.locator("[name=address_1]")).toHaveValue(
      "İstiklal Caddesi",
    );
    await expect(create.locator("[name=city]")).toHaveValue("İstanbul");
    await expect(create.locator("[name=country_code]")).toHaveValue("tr");
    await expect(create.locator("[name=confirm]")).not.toBeChecked();
    await context.clearCookies({ name: "fixture-customer-save" });
    await create.locator("[name=confirm]").check();
    await create.locator("button").click();
    await expect(page).toHaveURL(/result=saved/);
    await expect(
      page.locator("[name=operation][value=address_update]"),
    ).toHaveCount(2);
    let edit = page
      .locator("form")
      .filter({ has: page.locator("[name=operation][value=address_update]") })
      .last();
    await edit.locator("[name=address_name]").fill("Güncellenmiş adres");
    await edit.locator("[name=confirm]").check();
    await edit.locator("button").click();
    await expect(page).toHaveURL(/result=saved/);
    await expect(page.locator("[name=address_name]").nth(1)).toHaveValue(
      "Güncellenmiş adres",
    );
    await page.reload();
    await expect(page.locator("[name=address_name]").nth(1)).toHaveValue(
      "Güncellenmiş adres",
    );
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        `${locale} editor overflow ${width}`,
      );
    }
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      axe.violations.map((v) => ({
        id: v.id,
        targets: v.nodes.map((n) => n.target),
      })),
      [],
    );
    await page.locator("details").last().locator("summary").click();
    const deletion = page
      .locator("form")
      .filter({ has: page.locator("[name=operation][value=address_delete]") })
      .last();
    await deletion.locator("[name=confirm_address_id]").fill("cuaddr_wrong");
    await deletion.locator("[name=confirm]").check();
    await deletion.locator("button").click();
    await expect(
      deletion.locator("[data-customer-notice=invalid]"),
    ).toBeVisible();
    await expect(deletion.locator("[name=confirm_address_id]")).toHaveValue(
      "cuaddr_wrong",
    );
    await expect(deletion.locator("[data-customer-notice]")).toBeFocused();
    const confirmed = page
      .locator("form")
      .filter({ has: page.locator("[name=operation][value=address_delete]") })
      .last();
    await confirmed.locator("[name=confirm_address_id]").fill("cuaddr_created");
    await confirmed.locator("[name=confirm]").check();
    await confirmed.locator("button").click();
    await expect(page).toHaveURL(/result=saved/);
    await expect(
      page.locator("[name=operation][value=address_update]"),
    ).toHaveCount(1);
  }
  const nojs = await browser.newContext({ javaScriptEnabled: false });
  const p = await nojs.newPage();
  await p.goto(origin + "/en/customers");
  await p.locator("[name=q]").fill("ÇİLEK");
  await p.getByRole("button", { name: "Search", exact: true }).click();
  await expect(
    p.locator('a[href="/en/customers/cus_customerFixture"]'),
  ).toBeVisible();
  await p.locator('a[href="/en/customers/cus_customerFixture"]').click();
  await expect(p.locator("table")).toContainText(
    "9007199254740993.00000000000000000001",
  );
  await p.goto(origin + "/tr/customers/cus_customerFixture/edit");
  await p
    .locator("form")
    .first()
    .locator("[name=first_name]")
    .fill("JavaScript olmadan");
  await p.locator("form").first().locator("[name=confirm]").check();
  await p.locator("form").first().locator("button").click();
  await expect(p).toHaveURL(/result=saved/);
  await expect(
    p.locator("form").first().locator("[name=first_name]"),
  ).toHaveValue("JavaScript olmadan");
  await nojs.addCookies([
    { name: "fixture-customer-save", value: "uncertain", url: origin },
  ]);
  await p
    .locator("form")
    .first()
    .locator("[name=first_name]")
    .fill("No JS retained text");
  await p.locator("form").first().locator("[name=confirm]").check();
  await p.locator("form").first().locator("button").click();
  await expect(p.locator("[data-customer-notice=unconfirmed]")).toBeVisible();
  await expect(
    p.locator("form").first().locator("[name=first_name]"),
  ).toHaveValue("No JS retained text");
  await nojs.clearCookies({ name: "fixture-customer-save" });
  await p.goto(origin + "/tr/customers/cus_customerFixture/edit");
  await p.locator("details").first().locator("summary").click();
  const nojsDelete = p.locator("[data-customer-form=address_delete]").first();
  await nojsDelete.locator("[name=confirm_address_id]").fill("cuaddr_wrong");
  await nojsDelete.locator("[name=confirm]").check();
  await nojsDelete.locator("button").click();
  await expect(p.locator("[data-customer-notice=invalid]")).toBeVisible();
  await expect(p.locator("[name=confirm_address_id]").first()).toHaveValue(
    "cuaddr_wrong",
  );
  await nojs.close();
  assert.deepEqual(errors, []);
  console.log(
    "PASS native customer page/components with synthetic admin: EN/AR directory/search/pagination/profile/addresses/scoped-order accounting, exact decimals, escaped content, empty/error states, 320–1440px/RTL/axe, privacy headers and no-JavaScript search/detail. EN/AR/TR editor profile/address CRUD, stale forms, exact deletion confirmation, protected fields, read retry, rejected/unconfirmed text retention, address-create uncertainty, focused feedback, pending controls, country names, mobile/RTL/axe and no-JavaScript server actions including visible deletion errors. Not real login/deployment acceptance.",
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
  await writeFile(resolve(root, ".local/customer-browser.log"), logs.join(""));
  await rm(temp, { recursive: true, force: true });
}
