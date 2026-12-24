// Invoked only by the disposable native-schema fixture. No application adapters are replaced.
import assert from "node:assert/strict";
import {
  readFile,
  mkdtemp,
  mkdir,
  cp,
  copyFile,
  symlink,
  writeFile,
  rm,
} from "node:fs/promises";
import { resolve } from "node:path";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { createRequire } from "node:module";
import { expect } from "@playwright/test";
import { launchBrowser } from "./browser.mjs";
const root = resolve(import.meta.dirname, "..");
const fixture = JSON.parse(await readFile(process.argv[2], "utf8"));
assert.match(fixture.backend, /^http:\/\/127\.0\.0\.1:\d+$/);
const temp = await mkdtemp(resolve(root, ".local/shared-order-browser-"));
const children = [],
  logs = [];
let browser;
async function freePort() {
  const s = createServer();
  await new Promise((r) => s.listen(0, "127.0.0.1", r));
  const p = s.address().port;
  await new Promise((r) => s.close(r));
  return p;
}
async function start(app) {
  const dir = resolve(temp, app);
  await mkdir(dir);
  for (const name of ["app", "components", "lib", "public"])
    await cp(resolve(root, "apps", app, name), resolve(dir, name), {
      recursive: true,
    });
  for (const name of [
    "proxy.ts",
    "next.config.ts",
    "tsconfig.json",
    "next-env.d.ts",
    "postcss.config.mjs",
  ])
    await copyFile(resolve(root, "apps", app, name), resolve(dir, name));
  if (app === "storefront")
    await cp(resolve(root, "apps/storefront/types"), resolve(dir, "types"), {
      recursive: true,
    });
  await symlink(
    resolve(root, "apps", app, "node_modules"),
    resolve(dir, "node_modules"),
    "dir",
  );
  await writeFile(
    resolve(dir, "package.json"),
    JSON.stringify({ name: "disposable-shared-" + app, private: true }),
  );
  const env = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    NODE_ENV: "production",
    NODE_OPTIONS: "--max-old-space-size=1536",
    NEXT_TELEMETRY_DISABLED: "1",
    MEDUSA_BACKEND_URL: fixture.backend,
    MEDUSA_PUBLISHABLE_KEY: fixture.publishableKey,
    CUSTOMER_RETURNS_ENABLED: "true",
  };
  const binary = resolve(root, "apps", app, "node_modules/.bin/next");
  await new Promise((ok, fail) => {
    const build = spawn(binary, ["build", "--webpack"], {
      cwd: dir,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    children.push(build);
    const timer = setTimeout(() => {
      build.kill("SIGKILL");
      fail(Error(app + " build timeout"));
    }, 180000);
    for (const stream of [build.stdout, build.stderr])
      stream.on("data", (x) => logs.push(app + ": " + x.toString()));
    build.once("error", fail);
    build.once("exit", (code, signal) => {
      clearTimeout(timer);
      code === 0
        ? ok()
        : fail(Error(app + " build failed " + code + " " + signal));
    });
  });
  const port = await freePort();
  const child = spawn(
    binary,
    ["start", "--hostname", "0.0.0.0", "--port", String(port)],
    { cwd: dir, env, stdio: ["ignore", "pipe", "pipe"] },
  );
  children.push(child);
  await new Promise((ok, fail) => {
    const timer = setTimeout(
      () => fail(Error(app + " startup timeout")),
      90000,
    );
    for (const stream of [child.stdout, child.stderr])
      stream.on("data", (x) => {
        const text = x.toString();
        logs.push(app + ": " + text);
        if (text.includes("Ready in")) {
          clearTimeout(timer);
          ok();
        }
      });
    child.once("error", fail);
    child.once("exit", (code) => {
      clearTimeout(timer);
      fail(Error(app + " exited " + code));
    });
  });
  return `http://127.0.0.1:${port}`;
}
try {
  const store = await start("storefront"),
    dashboard = await start("dashboard");
  browser = await launchBrowser();
  const customer = await browser.newContext(),
    merchant = await browser.newContext();
  const page = await customer.newPage(),
    admin = await merchant.newPage();
  page.setDefaultTimeout(90000);
  admin.setDefaultTimeout(90000);
  await page.goto(store + "/en/account");
  let form = page.locator(".f-account-auth form");
  await form.locator("[name=email]").fill(fixture.customer.email);
  await form.locator("[name=password]").fill(fixture.customer.password);
  await form.locator("button").click();
  await expect(page).toHaveURL(/saved=signin/);
  await page.goto(store + "/en/account/orders/" + fixture.orderId);
  await expect(page.locator("[data-shipping-status]")).toBeVisible();
  form = page
    .locator("form")
    .filter({ has: page.locator("input[name=line_item_id]") });
  await form.locator("[name=quantity]").fill("1");
  await form.locator("[name=confirm]").check();
  await form.locator("button").click();
  await expect(page).toHaveURL(/return=|result=|saved=/);
  await admin.goto(dashboard + "/en/login");
  await expect(admin.locator('meta[name="referrer"]')).toHaveAttribute(
    "content",
    "same-origin",
  );
  const forged = await merchant.request.post(
    dashboard + "/api/merchant/login",
    {
      headers: {
        origin: "https://untrusted.example.test",
        "sec-fetch-site": "cross-site",
      },
      form: {
        email: fixture.merchant.email,
        password: fixture.merchant.password,
        locale: "en",
      },
    },
  );
  assert.equal(forged.status(), 403);
  form = admin.locator("form[action='/api/merchant/login']");
  await form.locator("[name=email]").fill(fixture.merchant.email);
  await form.locator("[name=password]").fill(fixture.merchant.password);
  await form.locator("button").click();
  await expect(admin).not.toHaveURL(/\/login/);
  // Concrete staging CSV blocker: test actual production routing/cookie/auth/API,
  // not the separate download fixture's synthetic upstream or injected token.
  const backendRequire = createRequire(
    resolve(root, "apps/backend/package.json"),
  );
  const { parseSpreadsheet } = backendRequire(
    "./.medusa/server/src/lib/bulk-import/spreadsheet.js",
  );
  const { validateRows } = backendRequire(
    "./.medusa/server/src/lib/bulk-import/validation.js",
  );
  const downloadPath = "/api/merchant/product-imports/download?template=";
  const anonymousDownload = await browser.newContext();
  assert.equal(
    (
      await anonymousDownload.request.get(dashboard + downloadPath + "csv")
    ).status(),
    401,
  );
  await anonymousDownload.close();
  for (const locale of ["en", "ar", "tr"]) {
    const pageResponse = await admin.goto(
      dashboard + `/${locale}/products/import`,
    );
    assert.equal(pageResponse.status(), 200);
    for (const format of ["csv", "xlsx", "tr-csv", "tr-xlsx"]) {
      const response = await merchant.request.get(
        dashboard + downloadPath + format,
      );
      assert.equal(
        response.status(),
        200,
        `Connected template ${locale}/${format}: HTTP ${response.status()}`,
      );
      assert.match(response.headers()["cache-control"], /private.*no-store/);
      assert.match(response.headers()["content-disposition"], /attachment;/);
      const rows = await parseSpreadsheet(
        await response.body(),
        format.endsWith("xlsx") ? "xlsx" : "csv",
      );
      assert.deepEqual(validateRows(rows).rows[0].errors, []);
    }
  }
  const [download] = await Promise.all([
    admin.waitForEvent("download"),
    admin.locator(`a[href="${downloadPath}csv"]`).click(),
  ]);
  assert.equal(await download.failure(), null);
  assert.equal(download.suggestedFilename(), "products-v1.csv");
  const fileChunks = [];
  for await (const chunk of await download.createReadStream())
    fileChunks.push(chunk);
  const downloadedRows = await parseSpreadsheet(
    Buffer.concat(fileChunks),
    "csv",
  );
  assert.deepEqual(validateRows(downloadedRows).rows[0].errors, []);
  console.log(
    "PASS connected CSV template path: production dashboard/proxy, actual merchant login cookie, native Medusa HTTP loaders/auth/database; EN/AR/TR import pages, four CSV/XLSX templates, anonymous rejection and real browser file download. No injected cookie, mocked route or staging acceptance.",
  );
  // Render unsaved edits using the actual storefront component, without save/publish.
  const publicContentBefore = await (
    await merchant.request.get(fixture.backend + "/store/storefront-content", {
      headers: { "x-publishable-api-key": fixture.publishableKey },
    })
  ).json();
  await admin.goto(dashboard + "/en/content");
  await expect(
    admin.getByRole("button", { name: "Preview current edits", exact: true }),
  ).toBeEnabled();
  const originalTitle = await admin
    .locator('[name="home_title_en"]')
    .inputValue();
  const originalRevision = await admin
    .locator('[name="_revision"]')
    .inputValue();
  await admin
    .locator('[name="home_title_en"]')
    .fill("Private unsaved storefront preview");
  await admin
    .locator('[name="privacy_en"]')
    .fill("Private policy preview — not published.");
  const previewTrigger = admin.getByRole("button", {
    name: "Preview current edits",
    exact: true,
  });
  await previewTrigger.click();
  const previewDialog = admin.locator("dialog.m-storefront-preview");
  await expect(previewDialog).toBeVisible();
  const previewFrame = admin.frameLocator(".m-storefront-preview iframe");
  await expect(previewFrame.locator(".f-intro h1")).toHaveText(
    "Private unsaved storefront preview",
    { timeout: 90000 },
  );
  await expect(
    previewFrame.locator("[data-storefront-draft-preview]"),
  ).toHaveAttribute("inert", "");
  await expect(previewDialog.locator("iframe")).toHaveAttribute(
    "sandbox",
    "allow-same-origin",
  );
  const firstImage = previewFrame.locator(".f-hero-backgrounds img").first();
  await expect
    .poll(() =>
      firstImage.evaluate((image) => image.complete && image.naturalWidth > 0),
    )
    .toBe(true);
  await previewDialog.getByLabel("Screen size").selectOption("390");
  await expect(previewDialog.locator("iframe")).toHaveCSS("width", "390px");
  await previewDialog
    .getByLabel("Page", { exact: true })
    .selectOption("privacy");
  await expect(previewFrame.locator("#f-main article")).toContainText(
    "Private policy preview — not published.",
    { timeout: 90000 },
  );
  await previewDialog.getByLabel("Content language").selectOption("ar");
  await expect(
    previewFrame.locator("[data-storefront-draft-preview]"),
  ).toHaveAttribute("dir", "rtl");
  await expect(previewFrame.locator("body")).toContainText(
    "لم تتم إضافة نص لهذه السياسة بعد.",
  );
  await admin.keyboard.press("Escape");
  await expect(previewDialog).not.toBeVisible();
  await expect(previewTrigger).toBeFocused();
  await expect(admin.locator('[name="home_title_en"]')).toHaveValue(
    "Private unsaved storefront preview",
  );
  const publicContentAfter = await (
    await merchant.request.get(fixture.backend + "/store/storefront-content", {
      headers: { "x-publishable-api-key": fixture.publishableKey },
    })
  ).json();
  assert.deepEqual(publicContentAfter, publicContentBefore);
  await admin.reload();
  await expect(admin.locator('[name="home_title_en"]')).toHaveValue(
    originalTitle,
  );
  await expect(admin.locator('[name="_revision"]')).toHaveValue(
    originalRevision,
  );
  const privateAssets = await browser.newContext();
  assert.equal(
    (
      await privateAssets.request.get(
        dashboard + "/api/merchant/content-preview/assets/wordmark.webp",
      )
    ).status(),
    401,
  );
  assert.equal(
    (
      await privateAssets.request.post(
        fixture.backend + "/admin/storefront-content/preview",
        { data: {} },
      )
    ).status(),
    401,
  );
  await privateAssets.close();
  console.log(
    "PASS private rendered draft preview: actual merchant session, native validation, shared storefront renderer/assets, unsaved heading/policy, mobile width, Arabic/empty-policy, inert sandbox, Escape/focus; saved draft/revision and published content unchanged.",
  );
  await admin.goto(dashboard + "/en/orders/returns");
  const article = admin.locator("article").filter({
    has: admin.locator(`input[name=order_id][value='${fixture.orderId}']`),
  });
  let lastConfirmation = 0;
  async function respectStepupCooldown() {
    // Exercise the installed security policy; do not reset its database budget.
    const remaining = 61000 - (Date.now() - lastConfirmation);
    if (remaining > 0) await admin.waitForTimeout(remaining);
  }
  async function confirm(target) {
    await respectStepupCooldown();
    await target.locator("[name=password]").fill(fixture.merchant.password);
    await target.locator("[name=confirmation]").check();
    const response = admin.waitForResponse(
      (r) =>
        r.request().method() === "POST" && r.url().includes("/orders/returns"),
    );
    await target.locator("button").click();
    await response;
    lastConfirmation = Date.now();
    await expect(admin).toHaveURL(/result=saved/);
    await admin.goto(dashboard + "/en/orders/returns");
  }
  form = article
    .locator("form")
    .filter({ has: admin.locator("input[name=action][value=request]") })
    .filter({ has: admin.locator("input[name=line_item_id]") });
  await confirm(form);
  form = article
    .locator("form")
    .filter({ has: admin.locator("select[name=action]") });
  await form.locator("select[name=action]").selectOption("approve");
  await confirm(form);
  form = article
    .locator("form")
    .filter({ has: admin.locator("input[name=action][value=inspect]") });
  await form.locator("input[name^=restockable_]").fill("0");
  await form.locator("input[name^=damaged_]").fill("1");
  await confirm(form);
  await article.locator("[data-partial-refund-preview]").click();
  form = admin.locator("[data-partial-refund-execute]");
  await respectStepupCooldown();
  await form.locator("[name=password]").fill(fixture.merchant.password);
  await form.locator("[name=confirmation]").check();
  await form.locator("button").click();
  await expect(admin).toHaveURL(/result=refund_finished/);
  await page.goto(store + "/en/account/orders/" + fixture.orderId);
  await expect(page.locator("[data-refund-state=recorded]")).toBeVisible();
  await expect(page.locator("[data-return-event=inspect]")).toBeVisible();
  await page.goto(store + "/ar/account/orders/" + fixture.orderId);
  await expect(page.locator("[data-refund-state=recorded]")).toBeVisible();
  const anonymous = await browser.newContext(),
    anon = await anonymous.newPage();
  await anon.goto(store + "/en/account/orders/" + fixture.orderId);
  await expect(anon).toHaveURL(store + "/en/account");
  await anonymous.close();
  console.log(
    "PASS connected browser: actual customer/merchant login, shared native backend, customer request -> merchant approve/inspect -> original payment refund -> customer recorded status; anonymous detail rejected. External payment transport synthetic; not deployed/provider acceptance.",
  );
} finally {
  if (browser) await browser.close();
  for (const child of children) child.kill("SIGTERM");
  await Promise.all(
    children.map(
      (child) =>
        new Promise((r) => {
          if (child.exitCode !== null) return r();
          const timer = setTimeout(() => {
            child.kill("SIGKILL");
            r();
          }, 5000);
          child.once("exit", () => {
            clearTimeout(timer);
            r();
          });
        }),
    ),
  );
  await writeFile(
    resolve(root, ".local/shared-order-browser.log"),
    logs.join(""),
    { mode: 0o600 },
  );
  await rm(temp, { recursive: true, force: true });
}
