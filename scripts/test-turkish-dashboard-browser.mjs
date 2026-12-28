// Real dashboard routes/layout/proxy/components/actions. ONLY the native admin adapter is synthetic.
// Does not claim deployed authentication, provider I/O or merchant-data persistence acceptance.
import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  cp,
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
const temp = await mkdtemp(resolve(root, ".local/turkish-dashboard-"));
let child, browser, authBackend;
const authRequests = [];
const privateRequests = [];
let privateFileMode = "ok";
const logs = [];
const env = {
  ...process.env,
  NODE_ENV: "production",
  NEXT_TELEMETRY_DISABLED: "1",
  MERCHANT_AUTH_EMAIL_ENABLED: "true",
  MERCHANT_AUTH_BRIDGE_SECRET: "fixture-not-live-bridge-".repeat(3),
};
function run(args) {
  return new Promise((ok, fail) => {
    const p = spawn(
      resolve(root, "apps/dashboard/node_modules/.bin/next"),
      args,
      { cwd: temp, env, stdio: ["ignore", "pipe", "pipe"] },
    );
    const timer = setTimeout(() => {
      p.kill("SIGKILL");
      fail(Error("Fixture build deadline"));
    }, 150000);
    p.stdout.on("data", (x) => logs.push(x.toString()));
    p.stderr.on("data", (x) => logs.push(x.toString()));
    p.once("exit", (code) => {
      clearTimeout(timer);
      code === 0 ? ok() : fail(Error(logs.join("").slice(-5000)));
    });
    p.once("error", fail);
  });
}
try {
  authBackend = createHttpServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    if (
      /^\/admin\/(product-catalog-export|product-imports\/|merchant-reports\?|merchant-report-jobs\/|policy-documents\/extract)/.test(
        req.url,
      )
    ) {
      privateRequests.push(req.url);
      assert.equal(
        req.headers.authorization,
        "Bearer synthetic-session-not-real",
      );
      if (privateFileMode === "wrong-type") {
        res.writeHead(200, { "content-type": "text/html" });
        res.end("UPSTREAM_PRIVATE_SENTINEL");
        return;
      }
      if (req.url === "/admin/policy-documents/extract") {
        const data = JSON.parse(raw);
        assert.equal(data.format, "txt");
        assert.equal(
          Buffer.from(data.content, "base64").toString(),
          "Synthetic policy upload",
        );
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ text: "Synthetic extracted policy" }));
        return;
      }
      const xlsx = req.url.includes("format=xlsx");
      res.writeHead(200, {
        "content-type": xlsx
          ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          : "text/csv; charset=utf-8",
        "content-disposition": 'attachment; filename="order-accounting-v1.csv"',
      });
      res.end(
        xlsx
          ? Buffer.from([80, 75, 3, 4, 0, 1, 2, 3])
          : Buffer.from("\uFEFFtitle,quantity\r\nÇilek,2\r\n"),
      );
      return;
    }
    if (
      ![
        "/integrations/merchant-auth/reset/request",
        "/integrations/merchant-auth/reset/confirm",
        "/integrations/merchant-auth/verification/confirm",
        "/admin/merchant-security",
      ].includes(req.url)
    ) {
      res.writeHead(404);
      res.end();
      return;
    }
    authRequests.push({
      path: req.url,
      body: JSON.parse(raw),
      bridge: req.headers["x-merchant-auth-bridge"],
      authorization: req.headers.authorization,
    });
    res.writeHead(202, { "Content-Type": "application/json" });
    res.end('{"success":true}');
  });
  await new Promise((ok) => authBackend.listen(0, "127.0.0.1", ok));
  env.MEDUSA_BACKEND_URL = `http://127.0.0.1:${authBackend.address().port}`;
  await symlink(
    resolve(root, "apps/dashboard/node_modules"),
    resolve(temp, "node_modules"),
    "dir",
  );
  for (const dir of ["app", "components", "lib", "public"])
    await cp(resolve(root, "apps/dashboard", dir), resolve(temp, dir), {
      recursive: true,
    });
  for (const file of [
    "proxy.ts",
    "next.config.ts",
    "postcss.config.mjs",
    "tsconfig.json",
    "next-env.d.ts",
  ])
    await copyFile(resolve(root, "apps/dashboard", file), resolve(temp, file));
  // The real content preview now shares the storefront renderer/styles. Resolve those
  // cross-app imports to source when this existing fixture is copied out of apps/.
  for (const file of [
    "components/content-storefront-preview.tsx",
    "lib/content-preview-actions.tsx",
  ]) {
    const path = resolve(temp, file);
    await writeFile(
      path,
      (await readFile(path, "utf8")).replaceAll(
        "../../storefront/",
        resolve(root, "apps/storefront") + "/",
      ),
    );
  }
  const fixtureTsconfig = JSON.parse(
    await readFile(resolve(temp, "tsconfig.json"), "utf8"),
  );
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
    resolve(temp, "package.json"),
    JSON.stringify({
      name: "turkish-dashboard-fixture",
      private: true,
      dependencies: { next: "16.2.11", react: "19.2.4", "react-dom": "19.2.4" },
    }),
  );
  const original = await readFile(
    resolve(root, "apps/dashboard/lib/medusa-admin.ts"),
    "utf8",
  );
  let adapter = await readFile(
    resolve(root, "scripts/fixtures/turkish-dashboard-admin.ts"),
    "utf8",
  );
  adapter = adapter.replace(
    /export type AdminProduct = any;\s*export type AdminVariant = any;\s*export type StockLocation = any;/,
    original.slice(
      original.indexOf("export type Merchant"),
      original.indexOf("export async function stockLocations"),
    ),
  );
  await writeFile(resolve(temp, "lib/medusa-admin.ts"), adapter);
  await run(["build", "--webpack"]);
  const probe = createServer();
  await new Promise((ok) => probe.listen(0, "127.0.0.1", ok));
  const port = probe.address().port;
  await new Promise((ok) => probe.close(ok));
  env.MERCHANT_DASHBOARD_ORIGIN = `http://127.0.0.1:${port}`;
  child = spawn(
    resolve(root, "apps/dashboard/node_modules/.bin/next"),
    ["start", "--hostname", "0.0.0.0", "--port", String(port)],
    { cwd: temp, env, stdio: ["ignore", "pipe", "pipe"] },
  );
  await new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(Error("Start deadline")), 60000);
    for (const stream of [child.stdout, child.stderr])
      stream.on("data", (x) => {
        logs.push(x.toString());
        if (x.toString().includes("Ready in")) {
          clearTimeout(timer);
          ok();
        }
      });
    child.once("exit", () => {
      clearTimeout(timer);
      fail(Error("Server exited"));
    });
  });
  const origin = `http://127.0.0.1:${port}`;
  browser = await launchBrowser();
  const context = await browser.newContext({ locale: "tr-TR" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.clock.install();
  async function authorizeLifecycle(panel, operation) {
    await panel.locator("[name=password]").fill("synthetic-password");
    await panel.locator("[name=confirm_checkout]").check();
    await panel.locator(`button[value=${operation}]`).click();
    await expect(panel.locator("[name=password]")).toHaveValue("");
    await expect
      .poll(
        async () =>
          await panel.locator("[data-payment-cooldown], [role=alert]").count(),
      )
      .toBeGreaterThan(0);
    if (await panel.locator("[data-payment-cooldown]").count())
      await page.clock.fastForward(61000);
  }
  for (const locale of ["en", "ar", "tr"]) {
    await rm(resolve(temp, "payment-lifecycle.json"), { force: true });
    await page.goto(
      origin + `/${locale}/payments/setup/stripe?environment=test`,
    );
    const panel = page.locator("[data-payment-lifecycle]");
    await expect(panel).toBeVisible();
    await expect(panel.locator("button[value=rotate]")).toBeDisabled();
    await authorizeLifecycle(panel, "verify");
    await expect(panel.locator("button[value=rotate]")).toBeEnabled();
    await expect(panel.locator("[name=password]")).toHaveValue("");
    await authorizeLifecycle(panel, "rotate");
    await expect(panel.locator("[name=revision]")).toHaveValue("2");
    await expect(panel.locator("button[value=rotate]")).toBeDisabled();
    const command = JSON.parse(
      await readFile(resolve(temp, "payment-lifecycle-command.json"), "utf8"),
    );
    assert.equal(command.operation, "rotate");
    assert.equal(command.confirmation, "rotate_test_checkout_credentials");
    assert.equal(command.draft_revision, 2);
    assert.equal(command.revision, 1);
    assert.ok(!("environment" in command));
    await authorizeLifecycle(panel, "disable");
    await expect(panel.locator("[name=revision]")).toHaveValue("3");
    await expect(panel.locator("button[value=disable]")).toBeDisabled();
    await expect(panel.locator("button[value=enable]")).toBeEnabled();
    await authorizeLifecycle(panel, "enable");
    await expect(panel.locator("[name=revision]")).toHaveValue("4");
    await expect(panel.locator("button[value=disable]")).toBeEnabled();
    await page.setViewportSize({ width: 390, height: 900 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    assert.deepEqual(
      (
        await new AxeBuilder({ page })
          .include("[data-payment-lifecycle]")
          .withTags(["wcag2a", "wcag2aa"])
          .analyze()
      ).violations,
      [],
    );
    await context.addCookies([
      { name: "fixture-payment-mode", value: "lost", url: origin },
    ]);
    await authorizeLifecycle(panel, "disable");
    await expect(panel.locator("[role=alert]")).toBeVisible();
    await expect(panel.locator("button[value=disable]")).toBeDisabled();
    await expect(panel.locator("[name=password]")).toHaveValue("");
    await expect(panel.locator("[name=confirm_checkout]")).not.toBeChecked();
    await context.clearCookies({ name: "fixture-payment-mode" });
    await page.reload();
    await expect(panel.locator("button[value=disable]")).toBeDisabled();
    await expect(panel.locator("button[value=enable]")).toBeEnabled();
  }
  await context.addCookies([
    { name: "fixture-payment-mode", value: "unavailable", url: origin },
  ]);
  await page.reload();
  await expect(page.locator("[data-payment-lifecycle]")).toHaveCount(0);
  await expect(page.locator("main [role=alert]")).toBeVisible();
  await context.clearCookies({ name: "fixture-payment-mode" });
  await rm(resolve(temp, "payment-lifecycle.json"), { force: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  console.log(
    "PASS payment lifecycle actual EN/AR/TR route/actions: saved-versus-selected status, explicit rotation, pause/resume, fresh account read, cleared secrets, uncertain-write lock and status-only reload, unavailable recovery, mobile/axe; synthetic admin only",
  );
  const fiscalDetails = {
    common_name: "Merchant device",
    organization: "Merchant business",
    organizational_unit: "Riyadh branch",
    vat_number: "300000000000003",
    serial_number: "1-Store|2-Online|3-Device001",
    registered_address: "Riyadh registered address",
    business_category: "Retail",
  };
  for (const locale of ["en", "ar", "tr"]) {
    await rm(resolve(temp, "fiscal-setup.json"), { force: true });
    await page.goto(origin + `/${locale}/settings/invoicing`);
    const fiscalForm = page
      .locator("main form")
      .filter({ has: page.locator("[name=operation][value=prepare]") });
    for (const [name, value] of Object.entries(fiscalDetails))
      await fiscalForm.locator(`[name=${name}]`).fill(value);
    await fiscalForm.locator("[name=password]").fill("synthetic-password");
    await fiscalForm.locator("[name=consent]").check();
    await fiscalForm.locator("button[type=submit]").click();
    await expect(page.locator("main [role=status]")).toBeVisible();
    const saved = JSON.parse(
      await readFile(resolve(temp, "fiscal-last-command.json"), "utf8"),
    );
    assert.equal(saved.operation, "prepare");
    assert.equal(saved.confirmation, "prepare_simulation_identity");
    assert.deepEqual(saved.identity, {
      ...fiscalDetails,
      invoice_type: "1100",
    });
    assert.match(saved.key, /^[a-f0-9]{32}$/);
    await expect(fiscalForm.locator("[name=password]")).toHaveValue("");
    const enrollForm = page
      .locator("main form")
      .filter({ has: page.locator("[name=operation][value=enroll]") });
    await enrollForm.locator("[name=otp]").fill("123456");
    await enrollForm.locator("[name=password]").fill("synthetic-password");
    await enrollForm.locator("[name=consent]").check();
    await enrollForm.locator("button[type=submit]").click();
    await expect(enrollForm).toHaveCount(0);
    const enrollment = JSON.parse(
      await readFile(resolve(temp, "fiscal-last-command.json"), "utf8"),
    );
    assert.equal(enrollment.confirmation, "enroll_simulation_only");
    assert.equal(enrollment.otp, "123456");
    await page.setViewportSize({ width: 390, height: 900 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    assert.deepEqual(
      (
        await new AxeBuilder({ page })
          .include("main")
          .withTags(["wcag2a", "wcag2aa"])
          .analyze()
      ).violations,
      [],
    );
    const retireForm = page
      .locator("main form")
      .filter({ has: page.locator("[name=operation][value=retire]") });
    await retireForm.locator("xpath=ancestor::details/summary").click();
    await retireForm.locator("[name=password]").fill("synthetic-password");
    await retireForm.locator("[name=consent]").check();
    await retireForm.locator("button[type=submit]").click();
    await expect(retireForm).toHaveCount(0);
  }
  await rm(resolve(temp, "fiscal-setup.json"), { force: true });
  await page.goto(origin + "/en/settings/invoicing");
  const uncertainPrepare = page
    .locator("main form")
    .filter({ has: page.locator("[name=operation][value=prepare]") });
  for (const [name, value] of Object.entries(fiscalDetails))
    await uncertainPrepare.locator(`[name=${name}]`).fill(value);
  await context.addCookies([
    { name: "fixture-fiscal-mode", value: "lost", url: origin },
  ]);
  await uncertainPrepare.locator("[name=password]").fill("synthetic-password");
  await uncertainPrepare.locator("[name=consent]").check();
  await uncertainPrepare.locator("button[type=submit]").click();
  await expect(page.locator("main [role=alert]")).toBeVisible();
  await expect(uncertainPrepare.locator("button[type=submit]")).toBeDisabled();
  await expect(uncertainPrepare.locator("[name=password]")).toHaveValue("");
  await expect(uncertainPrepare.locator("[name=organization]")).toHaveValue(
    fiscalDetails.organization,
  );
  await context.clearCookies({ name: "fixture-fiscal-mode" });
  await page.reload();
  await expect(
    page
      .locator("main form")
      .filter({ has: page.locator("[name=operation][value=enroll]") }),
  ).toHaveCount(1);
  await context.addCookies([
    { name: "fixture-fiscal-mode", value: "unavailable", url: origin },
  ]);
  await page.reload();
  await expect(page.locator("main [role=alert]")).toBeVisible();
  await expect(page.locator("main input[name=password]")).toHaveCount(0);
  await context.clearCookies({ name: "fixture-fiscal-mode" });
  await page.setViewportSize({ width: 1440, height: 900 });
  console.log(
    "PASS Saudi merchant onboarding actual EN/AR/TR route/actions: device preparation, one-time enrollment, permanent retirement, secret reset, lost-result lock/reload, unavailable recovery, mobile/axe; synthetic admin only",
  );
  let response = await page.goto(origin + "/products?q=ÇİLEK&status=draft");
  assert.equal(new URL(page.url()).pathname, "/tr/products");
  await expect(page.locator("html")).toHaveAttribute("lang", "tr");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.locator("h1")).toContainText("Ürünler");
  await expect(page.locator("[name=q]")).toHaveValue("ÇİLEK");
  await page.getByRole("link", { name: "English", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/products\?/);
  assert.equal(new URL(page.url()).searchParams.get("q"), "ÇİLEK");
  assert.equal(new URL(page.url()).searchParams.get("status"), "draft");
  assert.equal(
    (await context.cookies()).find((c) => c.name === "bubbles-merchant-locale")
      ?.value,
    "en",
  );
  await page.goto(origin + "/products");
  assert.equal(new URL(page.url()).pathname, "/en/products");
  await page.goto(origin + "/tr/products?lang=tr");
  assert.equal(
    (await context.cookies()).some((c) => c.name === "bubbles-locale"),
    false,
  );
  const routes = [
    ["", "Genel bakış"],
    ["products", "Ürünler"],
    ["products/new", "Ürün ekle"],
    ["products/prod_fixture", "Ürünü düzenle"],
    ["products/import", "Toplu ürün yükleme"],
    ["products/import?id=imp_" + "a".repeat(32), "Toplu ürün yükleme"],
    ["discounts", "İndirimler ve teklifler"],
    ["taxonomy", "Koleksiyonlar ve kategoriler"],
    ["taxonomy?kind=category", "Koleksiyonlar ve kategoriler"],
    ["taxonomy?kind=collection&page=2", "Koleksiyonlar ve kategoriler"],
    ["customers", "Müşteriler"],
    ["customers/cus_fixture", "Müşteri kaydı"],
    ["settings", "Mağaza markası"],
    ["content", "Mağaza içeriği"],
    ["media", "Medya kütüphanesi"],
    ["commerce", "Pazarlar, para birimi ve vergi"],
    ["shipping", "Kargo ve teslimat"],
    ["blog", "Dergi ve makaleler"],
    ["blog/post_fixture", "Makaleyi düzenle"],
    ["orders", "Ödenmiş sipariş işlemleri"],
    ["orders/lifecycle", "Teslimat onayı"],
    ["orders/invoices", "Suudi Arabistan sipariş belgeleri"],
    ["settings/invoicing/production", "Suudi Arabistan gerçek faturalama"],
    ["orders/shipments", "Seçili ürün gönderileri"],
    ["orders/reviews", "Sipariş inceleme kararları"],
    ["orders/returns", "Fiziksel iadeler"],
    ["payments", "Ödemeler ve faturalama"],
    ["payments/connection", "Ödeme hesabı bağlantısı"],
    ["payments/setup/stripe", "Stripe"],
    ["payments/setup/iyzico", "iyzico"],
    ["payments/setup/moyasar", "Moyasar"],
    ["payments?gateway=nowpayments", "Ödemeler ve faturalama"],
    ["payments/activity", "Ödeme hareketleri"],
    ["payments/completions", "Ödeme tamamlama tanıları"],
    ["reports", "Sipariş ve ödeme raporları"],
    ["reports/jobs", "Özel rapor dosyaları"],
    ["security", "Hesap güvenliği"],
    ["agents", "Yapay zekâ bağlantıları"],
    ["login", "Satıcı girişi"],
    ["forgot-password", "Parolanızı sıfırlayın"],
    ["reset-password", "Yeni parola seçin"],
    ["verify-email", "E-posta adresinizi doğrulayın"],
  ];
  routes.push(["setup", "Kurulum ayarları"]);
  for (const [path, heading] of routes) {
    response = await page.goto(`${origin}/tr/${path}`);
    assert.equal(response.status(), 200, `${path} status`);
    await expect(page.locator("h1").first()).toContainText(heading);
    assert.equal(await page.locator("html").getAttribute("lang"), "tr");
    await page
      .locator("details")
      .evaluateAll((nodes) => nodes.forEach((n) => (n.open = true)));
    await page.evaluate(() => document.fonts.ready);
    const body = await page.locator("body").innerText();
    if (path.startsWith("products/import?id="))
      assert.ok(body.includes("Dosyada yinelenen SKU"));
    if (path === "discounts") {
      await expect(
        page.locator("#offer-create [name=starts_at]"),
      ).toBeVisible();
      await expect(page.locator("[data-offer] [name=ends_at]")).toHaveValue(
        "2026-12-10T10:00",
      );
    }
    if (path === "setup") {
      await expect(page.locator("main")).toContainText("Yapılandırma bulundu");
      await expect(page.locator("main")).toContainText("Kurulum gerekli");
      await expect(page.locator("main")).toContainText("Durum kullanılamıyor");
      await expect(page.locator('a[href="/tr/commerce"]').last()).toBeVisible();
    }
    if (path === "reports") {
      const analytics = page.locator("[data-merchant-analytics]");
      await expect(analytics).toContainText("İşleniyor");
      await expect(analytics).toContainText("Europe/Istanbul");
      // The route sweep above opens all details for full-page accessibility checks.
      await analytics.locator("summary").click();
      await expect(analytics.locator("details")).not.toHaveAttribute(
        "open",
        "",
      );
      await analytics.locator("summary").click();
      await expect(analytics.locator("details")).toHaveAttribute("open", "");
      await expect(analytics.locator("details")).toContainText("2026-11-01");
      await expect(analytics.locator("details tbody tr")).toHaveCount(4);
      await expect(page.locator("[data-merchant-analytics]")).toContainText(
        "Mağaza etkinliği",
      );
      await expect(page.locator("[data-merchant-analytics]")).toContainText(
        "40",
      );
    }
    if (path === "media")
      await expect(page.locator("[name=alt_en]").last()).toHaveValue(
        "Merchant image description",
      );
    assert.ok(!body.includes("Application error"), path);
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        `${path} overflow ${width}`,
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
      `axe ${path}`,
    );
    if (path === "products/prod_fixture") {
      assert.ok(body.includes("Özgün Türkçe metin"));
      await expect(page.locator("#variants")).toContainText("1.234");
      await expect(page.locator("[name=title_en]")).toHaveValue(
        "Merchant English title",
      );
      assert.ok(body.includes("USD"));
    }
    console.log("PASS Turkish populated route /tr/" + path);
  }
  assert.equal(
    (await page.goto(origin + "/tr/dev/components")).status(),
    404,
    "development showcase stays closed in production",
  );
  // Setup and shared navigation regression: actual Next routes/components, synthetic read failures only.
  for (const [locale, title, refresh] of [
    ["en", "Store setup", "Refresh status"],
    ["ar", "إعداد المتجر", "تحديث الحالة"],
    ["tr", "Kurulum ayarları", "Durumu yenile"],
  ]) {
    await page.goto(`${origin}/${locale}/setup`);
    await expect(page.locator("h1")).toHaveText(title);
    await expect(page.locator("[data-setup-step]")).toHaveCount(4);
    await expect(page.locator(".m-setup-summary")).toContainText("1");
    await context.addCookies([
      { name: "fixture-setup", value: "configured", url: origin },
    ]);
    await page.getByRole("button", { name: refresh, exact: true }).click();
    await expect(page.locator(".m-setup-state-configured")).toHaveCount(4);
    await context.addCookies([
      { name: "fixture-setup", value: "malformed", url: origin },
      { name: "fixture-brand-unavailable", value: "1", url: origin },
    ]);
    await page.getByRole("button", { name: refresh, exact: true }).click();
    await expect(page.locator(".m-setup-state-unavailable")).toHaveCount(4);
    await expect(page.locator(".m-service-notice")).toBeVisible();
    await expect(page.locator("main [role=alert]")).toBeVisible();
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 600 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        `setup ${locale} ${width}`,
      );
    }
    await expect(
      page.locator('.m-sidebar a[aria-current="page"]'),
    ).toHaveAttribute("href", `/${locale}/setup`);
    await page.locator(".m-sidebar nav a").last().focus();
    const position = await page
      .locator(".m-sidebar nav a")
      .last()
      .boundingBox();
    assert.ok(
      position.y >= 0 && position.y + position.height <= 600,
      "last sidebar action scrolls into view",
    );
    await expect(page).toHaveTitle(/\S/); // Wait for metadata streamed after router.refresh.
    const accessibility = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      accessibility.violations.map((v) => v.id),
      [],
      `setup unavailable ${locale}`,
    );
    await context.clearCookies({ name: "fixture-setup" });
    await context.clearCookies({ name: "fixture-brand-unavailable" });
  }
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(origin + "/tr/setup");
  await page.locator(".m-mobile-menu button").first().click();
  await expect(
    page
      .getByRole("dialog")
      .getByRole("link", { name: "Mağaza kurulumu", exact: true }),
  ).toHaveAttribute("href", "/tr/setup");
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "Koleksiyonlar ve kategoriler", exact: true })
    .click();
  await expect(page).toHaveURL(/\/tr\/taxonomy$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  console.log(
    "PASS setup refresh/failure recovery, strict status evidence, shared brand-read outage fallback and scrollable navigation in EN/AR/TR; synthetic admin only",
  );
  for (const locale of ["en", "ar", "tr"]) {
    await page.goto(`${origin}/${locale}/agents`);
    await expect(page.locator('main [role="alert"]')).toBeVisible();
    await expect(page.locator('main input[name="password"]')).toHaveCount(0);
    await context.addCookies([
      { name: "fixture-agent", value: "enabled", url: origin },
    ]);
    await page.reload();
    const create = page
      .locator("main form")
      .filter({ has: page.locator('input[name="operation"][value="create"]') });
    await create.locator("[name=name]").fill("My chosen agent");
    await create.locator("[name=password]").fill("synthetic-only-password");
    await create.locator("[name=confirm]").check();
    await create.locator("button[type=submit]").click();
    await expect(create.locator("input[readonly]")).toHaveValue(
      "bsa_" + "a".repeat(43),
    );
    assert.ok(!page.url().includes("bsa_"));
    await page.reload();
    await expect(page.locator("input[readonly]")).toHaveCount(0);
    await expect(page.locator("input[name=password]")).toHaveValue("");
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        `agents ${locale} ${width}`,
      );
    }
    await expect(page).toHaveTitle(/\S/);
    assert.deepEqual(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze()
      ).violations.map((v) => v.id),
      [],
      `agents ${locale} axe`,
    );
    await page.locator("main details summary").click();
    await page.locator("main details a").click();
    await expect(page.locator(".m-product-form [name=title_en]")).toHaveValue(
      "Agent proposed soap",
    );
    await expect(page.locator(".m-product-form [name=title_ar]")).toHaveValue(
      "عنوان التاجر",
    );
    await context.addCookies([
      { name: "fixture-agent", value: "stale", url: origin },
    ]);
    await page.reload();
    await expect(page.locator(".m-product-form [name=title_en]")).toHaveValue(
      "Merchant English title",
    );
    await context.clearCookies({ name: "fixture-agent" });
  }
  console.log(
    "PASS AI connection UI disabled/one-time key/nonpersistent secret, EN/AR/TR responsive/axe and proposal review/stale refusal; synthetic admin transport only",
  );
  for (const locale of ["en", "ar", "tr"]) {
    await context.addCookies([
      { name: "fixture-offer-save", value: "rejected", url: origin },
    ]);
    await page.goto(`${origin}/${locale}/discounts?saved=offer`);
    const form = page.locator("#offer-create");
    await expect(page.locator("[data-offer-saved]")).toBeVisible();
    await form.locator("[name=code]").fill("KEPT_10");
    await form.locator("[name=percentage]").fill("12.50");
    await form.locator("[name=mode]").selectOption("automatic");
    await form.locator("[name=starts_at]").fill("2027-01-01T10:00");
    await form.locator("[name=ends_at]").fill("2027-01-02T10:00");
    await form.locator("[name=confirm]").check();
    await form.locator("button[type=submit]").click();
    await expect(form.locator("[data-offer-save-error]")).toBeVisible();
    await expect(form.locator("[name=code]")).toHaveValue("KEPT_10");
    await expect(form.locator("[name=percentage]")).toHaveValue("12.50");
    await expect(form.locator("[name=mode]")).toHaveValue("automatic");
    await expect(form.locator("[name=starts_at]")).toHaveValue(
      "2027-01-01T10:00",
    );
    await expect(page.locator("[data-offer-saved]")).toHaveCount(0);
    await expect(form.locator("[data-offer-save-error]")).toBeFocused();
    await page.evaluate(
      () => (document.querySelector("#offer-create").noValidate = true),
    );
    await form.locator("[name=percentage]").fill("101");
    await form.locator("[name=confirm]").check();
    await form.locator("button[type=submit]").click();
    await expect(form.locator("[name=percentage]")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await form.locator("[data-offer-save-error] a").first().click();
    await expect(form.locator("[name=percentage]")).toBeFocused();
    await context.addCookies([
      { name: "fixture-offer-save", value: "success", url: origin },
    ]);
    await form.locator("[name=percentage]").fill("12.50");
    await form.locator("[name=confirm]").check();
    await form.locator("button[type=submit]").click();
    await expect(page).toHaveURL(`${origin}/${locale}/discounts?saved=offer`);
    await expect(page.locator("[data-offer-saved]")).toBeVisible();
    await expect(page.locator("[data-offer-save-error]")).toHaveCount(0);
    await context.clearCookies({ name: "fixture-offer-save" });
  }
  console.log(
    "PASS discounts preserved code/percentage/mode/UTC dates, linked validation, focused summary, stale-success removal and confirmed retry EN/AR/TR; synthetic writes only",
  );
  // Discounts reuse the same recovery contract without changing native promotion writes.
  for (const locale of ["en", "ar", "tr"]) {
    const base = `${origin}/${locale}/discounts`;
    await context.addCookies([
      { name: "fixture-list-case", value: "empty", url: origin },
    ]);
    await page.goto(base);
    await expect(page.locator('[data-list-state="empty"]')).toBeVisible();
    await expect(page.locator("#offer-create")).toBeVisible();
    await context.addCookies([
      { name: "fixture-list-case", value: "paging", url: origin },
    ]);
    await page.goto(base);
    await expect(page.locator("[data-list-range]")).toBeVisible();
    await page.locator("main nav.m-pagination a").last().click();
    await expect(page).toHaveURL(base + "?p=2");
    await expect(page.locator("[data-offer]")).toHaveCount(1);
    await context.addCookies([
      { name: "fixture-fail", value: "1", url: origin },
    ]);
    await page.reload();
    await expect(page.locator('[data-list-state="error"]')).toBeVisible();
    await expect(page.locator("#offer-create")).toHaveCount(0);
    assert.equal(
      new URL(
        await page.locator('[data-list-state="error"] a').getAttribute("href"),
        origin,
      ).searchParams.get("p"),
      "2",
    );
    await context.clearCookies({ name: "fixture-fail" });
    await page.locator('[data-list-state="error"] a').click();
    await expect(page.locator("[data-offer]")).toHaveCount(1);
    await page.goto(base + "?p=999");
    await expect(page.locator('[data-list-state="page"]')).toBeVisible();
    await page.locator('[data-list-state="page"] a').click();
    await expect(page).toHaveURL(base);
    await page.goto(base + "?p=not-a-page");
    await expect(page.locator("[data-offer]")).toHaveCount(1);
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        `discounts ${locale} ${width}`,
      );
    }
    await expect(page).toHaveTitle(/\S/);
    assert.deepEqual(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze()
      ).violations.map((v) => v.id),
      [],
      `discounts ${locale} axe`,
    );
    await context.clearCookies({ name: "fixture-list-case" });
  }
  console.log(
    "PASS discounts EN/AR/TR empty/page/failure recovery, safe create gating on unavailable reads, pagination, mobile and axe; synthetic reads only",
  );
  // Existing Blog save/publish/unpublish actions with bounded recovery.
  for (const locale of ["en", "ar", "tr"]) {
    await context.addCookies([
      { name: "fixture-blog-save", value: "conflict", url: origin },
    ]);
    await page.goto(`${origin}/${locale}/blog/post_fixture`);
    const article = page.locator("main form[aria-busy]");
    await article.locator("[name=title_en]").fill("Kept article title");
    await article.locator("[name=body_en]").fill("Kept article body");
    await article.locator("button[value=save]").click();
    await expect(article.locator("[data-blog-notice=conflict]")).toBeVisible();
    await expect(article.locator("[data-blog-notice=conflict]")).toBeFocused();
    await expect(article.locator("[name=body_en]")).toHaveValue(
      "Kept article body",
    );
    await context.addCookies([
      { name: "fixture-blog-save", value: "uncertain", url: origin },
    ]);
    await article.locator("button[value=save]").click();
    await expect(
      article.locator("[data-blog-notice=unconfirmed]"),
    ).toBeVisible();
    await expect(article.locator("[name=title_en]")).toHaveValue(
      "Kept article title",
    );
    await article.locator("[name=title_ar]").fill("");
    await article.locator("[name=confirm]").check();
    await article.locator("button[value=publish]").click();
    await expect(article.locator("[name=title_ar]")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await article
      .locator('[data-blog-notice] a[href="#blog-title_ar"]')
      .click();
    await expect(article.locator("[name=title_ar]")).toBeFocused();
    await article.locator("[name=title_ar]").fill("مقال جديد");
    await context.addCookies([
      { name: "fixture-blog-save", value: "success", url: origin },
    ]);
    await article.locator("button[value=save]").click();
    await expect(article.locator("[data-blog-notice=saved]")).toBeVisible();
    await article.locator("[name=confirm]").check();
    await article.locator("button[value=publish]").click();
    await expect(article.locator("[data-blog-notice=published]")).toBeVisible();
    await article
      .locator("[name=body_en]")
      .fill("Unsaved text survives unpublishing");
    await article.locator("[name=confirm]").check();
    await article.locator("button[value=unpublish]").click();
    await expect(
      article.locator("[data-blog-notice=unpublished]"),
    ).toBeVisible();
    await expect(article.locator("[name=body_en]")).toHaveValue(
      "Unsaved text survives unpublishing",
    );
    await expect(page).toHaveTitle(/\S/);
    assert.deepEqual(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze()
      ).violations.map((v) => v.id),
      [],
      `blog editor ${locale} axe`,
    );
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        `blog ${locale} ${width}`,
      );
    }
    await context.clearCookies({ name: "fixture-blog-save" });
    await context.addCookies([
      { name: "fixture-list-case", value: "empty", url: origin },
    ]);
    await page.goto(`${origin}/${locale}/blog`);
    await expect(page.locator("[data-list-state=empty]")).toBeVisible();
    await context.addCookies([
      { name: "fixture-list-case", value: "paging", url: origin },
    ]);
    await page.goto(`${origin}/${locale}/blog?page=999`);
    await expect(page.locator("[data-list-state=page]")).toBeVisible();
    await page.locator("[data-list-state=page] a").click();
    await expect(page).toHaveURL(`${origin}/${locale}/blog`);
    await page.goto(`${origin}/${locale}/blog?page=2`);
    await context.addCookies([
      { name: "fixture-fail", value: "1", url: origin },
    ]);
    await page.reload();
    await expect(page.locator("[data-list-state=error]")).toBeVisible();
    await context.clearCookies({ name: "fixture-fail" });
    await page.locator("[data-list-state=error] a").click();
    await expect(page).toHaveURL(`${origin}/${locale}/blog?page=2`);
    await expect(page.locator("[data-list-range]")).toBeVisible();
    await context.clearCookies({ name: "fixture-list-case" });
  }
  console.log(
    "PASS Blog EN/AR/TR bounded recovery/conflict/uncertain/linked validation/focus, save/publish/unpublish, unsaved text preservation, list recovery/mobile/axe; synthetic admin only",
  );
  const libraryImage = await readFile(
    resolve(root, "apps/dashboard/public/bubbles/icon.png"),
  );
  for (const locale of ["en", "ar", "tr"]) {
    for (const resource of ["content", "media"]) {
      await context.addCookies([
        { name: "fixture-fail", value: "1", url: origin },
      ]);
      await page.goto(`${origin}/${locale}/${resource}`);
      await expect(page.locator("[data-resource-unavailable]")).toBeVisible();
      await context.clearCookies({ name: "fixture-fail" });
      await page.locator("[data-resource-unavailable] a").click();
      await expect(page.locator("[data-resource-unavailable]")).toHaveCount(0);
    }
    await context.addCookies([
      { name: "fixture-content-choices-fail", value: "1", url: origin },
    ]);
    await page.goto(`${origin}/${locale}/content`);
    await expect(
      page.locator("[data-content-choices-unavailable]"),
    ).toBeVisible();
    await expect(page.locator("[name=home_title_en]")).toHaveValue(
      "Merchant heading",
    );
    await context.clearCookies({ name: "fixture-content-choices-fail" });
    await context.addCookies([
      { name: "fixture-resource-save", value: "conflict", url: origin },
    ]);
    await page.goto(`${origin}/${locale}/content`);
    const editor = page.locator("form.m-guided-content");
    // The route fixture has partial initial content; native schema validation is covered separately.
    await editor.evaluate((form) => (form.noValidate = true));
    await editor.locator("[name=home_title_en]").fill("Kept content heading");
    await editor.locator("button[value=save]").click();
    await expect(
      editor.locator("[data-content-notice=conflict]"),
    ).toBeVisible();
    await expect(editor.locator("[name=home_title_en]")).toHaveValue(
      "Kept content heading",
    );
    await expect(
      editor.locator("[data-content-notice=conflict]"),
    ).toBeFocused();
    await context.addCookies([
      { name: "fixture-resource-save", value: "uncertain", url: origin },
    ]);
    await editor.locator("button[value=save]").click();
    await expect(
      editor.locator("[data-content-notice=unconfirmed]"),
    ).toBeVisible();
    await context.addCookies([
      { name: "fixture-resource-save", value: "success", url: origin },
    ]);
    await editor.locator("button[value=save]").click();
    await expect(editor.locator("[data-content-notice=saved]")).toBeVisible();
    await editor.locator("button[value=publish]").click();
    await expect(
      editor.locator("[data-content-notice=published]"),
    ).toBeVisible();
    await expect(editor.locator("[name=home_title_en]")).toHaveValue(
      "Kept content heading",
    );
    await page.goto(`${origin}/${locale}/media`);
    const upload = page.locator("[data-library-form=upload]");
    await upload
      .locator("[name=alt_en]")
      .fill("Unsaved English image description");
    await upload.locator("[name=alt_ar]").fill("وصف الصورة");
    await upload.locator("[name=image]").setInputFiles({
      name: "library.png",
      mimeType: "image/png",
      buffer: libraryImage,
    });
    await context.addCookies([
      { name: "fixture-resource-save", value: "conflict", url: origin },
    ]);
    await upload.locator("button[type=submit]").click();
    await expect(
      upload.locator("[data-library-notice=conflict]"),
    ).toBeVisible();
    await expect(upload.locator("[name=alt_en]")).toHaveValue(
      "Unsaved English image description",
    );
    await expect(
      upload.locator("[data-library-notice=conflict]"),
    ).toBeFocused();
    assert.equal(
      await upload
        .locator("[name=image]")
        .evaluate((input) => input.files.length),
      0,
    );
    await context.addCookies([
      { name: "fixture-resource-save", value: "uncertain", url: origin },
    ]);
    await upload.locator("[name=image]").setInputFiles({
      name: "library.png",
      mimeType: "image/png",
      buffer: libraryImage,
    });
    await upload.locator("button[type=submit]").click();
    await expect(
      upload.locator("[data-library-notice=unconfirmed]"),
    ).toBeVisible();
    await context.addCookies([
      { name: "fixture-resource-save", value: "success", url: origin },
    ]);
    await upload.locator("[name=image]").setInputFiles({
      name: "library.png",
      mimeType: "image/png",
      buffer: libraryImage,
    });
    await upload.locator("button[type=submit]").click();
    await expect(upload.locator("[data-library-notice=saved]")).toBeVisible();
    await expect(upload.locator("[name=_revision]")).toHaveValue(
      "media-saved-revision",
    );
    const update = page.locator("[data-library-form=update]").first();
    await update.locator("[name=alt_en]").fill("Updated image description");
    await update.locator("button[type=submit]").click();
    await expect(update.locator("[data-library-notice=saved]")).toBeVisible();
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        `media ${locale} ${width}`,
      );
    }
    await expect(page).toHaveTitle(/\S/);
    assert.deepEqual(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze()
      ).violations.map((v) => v.id),
      [],
      `media ${locale} axe`,
    );
    await context.clearCookies({ name: "fixture-resource-save" });
  }
  console.log(
    "PASS content/media EN/AR/TR load recovery, optional picker outage, bounded conflict/uncertain preservation, confirmed save/publish, file reselection, media update/revision, mobile/axe; synthetic native transport only",
  );
  // Actual list routes: distinct empty/search/page/load states and encoded filter recovery.
  for (const locale of ["en", "ar", "tr"]) {
    for (const resource of ["products", "customers"]) {
      const filter = resource === "products" ? "status=draft" : "account=guest";
      const query = "q=" + encodeURIComponent("Çağrı & soap") + "&" + filter;
      await context.addCookies([
        { name: "fixture-list-case", value: "empty", url: origin },
      ]);
      await page.goto(`${origin}/${locale}/${resource}?${query}`);
      await expect(page.locator('[data-list-state="filtered"]')).toBeVisible();
      await page.locator('[data-list-state="filtered"] a').click();
      await expect(page).toHaveURL(`${origin}/${locale}/${resource}`);
      await expect(page.locator('[data-list-state="empty"]')).toBeVisible();
      assert.equal(await page.locator("main tbody tr").count(), 0);
      await context.addCookies([
        { name: "fixture-list-case", value: "paging", url: origin },
      ]);
      await page.goto(`${origin}/${locale}/${resource}?${query}`);
      const nav = page.locator("main nav.m-pagination");
      const nextHref = await nav.locator("a").last().getAttribute("href");
      const next = new URL(nextHref, origin);
      assert.equal(next.searchParams.get("q"), "Çağrı & soap");
      assert.equal(
        next.searchParams.get(resource === "products" ? "status" : "account"),
        resource === "products" ? "draft" : "guest",
      );
      await nav.locator("a").last().click();
      await expect(page.locator("main table tbody tr")).toHaveCount(
        resource === "products" ? 20 : 25,
      );
      await expect(page.locator("[data-list-range]")).toBeVisible();
      await page.goto(
        `${origin}/${locale}/${resource}?${query}&${resource === "products" ? "p=999" : "offset=10000"}`,
      );
      await expect(page.locator('[data-list-state="page"]')).toBeVisible();
      const firstHref = await page
        .locator('[data-list-state="page"] a')
        .getAttribute("href");
      assert.equal(
        new URL(firstHref, origin).searchParams.get("q"),
        "Çağrı & soap",
      );
      await page.locator('[data-list-state="page"] a').click();
      await expect(page.locator("main table tbody tr")).toHaveCount(
        resource === "products" ? 20 : 25,
      );
      await context.addCookies([
        { name: "fixture-fail", value: "1", url: origin },
      ]);
      await page.reload();
      await expect(page.locator('[data-list-state="error"]')).toBeVisible();
      await context.clearCookies({ name: "fixture-fail" });
      await page.locator('[data-list-state="error"] a').click();
      await expect(page.locator("main table tbody tr")).toHaveCount(
        resource === "products" ? 20 : 25,
      );
      assert.equal(new URL(page.url()).searchParams.get("q"), "Çağrı & soap");
      for (const width of [320, 390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          true,
          `${resource} ${locale} ${width}`,
        );
      }
      await expect(page).toHaveTitle(/\S/);
      const listAxe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      assert.deepEqual(
        listAxe.violations.map((v) => v.id),
        [],
        `${resource} ${locale} list axe`,
      );
      await context.clearCookies({ name: "fixture-list-case" });
    }
  }
  await page.goto(origin + "/tr/products");
  await expect(page.locator("main table")).toContainText(
    "Çilek sabunu ıİşğçöü",
  );
  await expect(page.locator("main table")).not.toContainText(
    "Merchant English title",
  );
  console.log(
    "PASS product/customer empty/filter/page/load recovery, encoded pagination and Turkish product source; EN/AR/TR actual routes with synthetic reads",
  );
  // Real taxonomy server actions against stateful synthetic native-shaped records.
  await page.goto(origin + "/tr/taxonomy");
  const createCollection = page.locator("main .m-taxonomy-form").first();
  await createCollection
    .locator("[name=name]")
    .fill("Yeni koleksiyon ıİşğçöü <img src=x>");
  await createCollection.locator("[name=handle]").fill("new-native-collection");
  await createCollection.locator("[name=confirm]").check();
  await createCollection
    .getByRole("button", { name: "Koleksiyon oluştur", exact: true })
    .click();
  await expect(page.locator("main [role=status]")).toContainText(
    "Katalog düzenlemesi kaydedildi.",
  );
  await expect(page.locator(".m-taxonomy-record").first()).toContainText(
    "Yeni koleksiyon ıİşğçöü <img src=x>",
  );
  assert.equal(await page.locator("img[src=x]").count(), 0);
  let entry = page
    .locator(".m-taxonomy-record")
    .filter({ hasText: "new-native-collection" });
  await entry.locator("summary").first().click();
  await entry.locator("[name=name]").fill("Edited collection");
  await entry.locator(".m-taxonomy-form [name=confirm]").check();
  await entry
    .getByRole("button", { name: "Düzenlemeyi kaydet", exact: true })
    .click();
  await expect(
    page.locator(".m-taxonomy-record").first().locator("h2"),
  ).toHaveText("Edited collection");
  entry = page
    .locator(".m-taxonomy-record")
    .filter({ hasText: "new-native-collection" });
  await entry.locator("summary").nth(1).click();
  const deletion = entry.locator("details").nth(1).locator("form");
  await deletion.locator("[name=confirm_handle]").fill("new-native-collection");
  await deletion.locator("[name=confirm]").check();
  await deletion
    .getByRole("button", { name: "Boş kaydı sil", exact: true })
    .click();
  await expect(page.locator("main [role=status]")).toContainText(
    "Katalog düzenlemesi kaydedildi.",
  );
  await expect(
    page
      .locator(".m-taxonomy-record h2")
      .filter({ hasText: "Edited collection" }),
  ).toHaveCount(0);
  await page.goto(origin + "/tr/taxonomy?kind=category");
  const createCategory = page.locator("main .m-taxonomy-form").first();
  await createCategory.locator("[name=name]").fill("Yeni alt kategori");
  await createCategory.locator("[name=handle]").fill("new-native-category");
  await createCategory.locator("[name=description]").fill("Original source");
  await createCategory
    .locator("[name=parent_category_id]")
    .selectOption("pcat_fixture");
  await createCategory.locator("[name=rank]").fill("2");
  await createCategory.locator("[name=is_internal]").check();
  await createCategory.locator("[name=confirm]").check();
  await createCategory
    .getByRole("button", { name: "Kategori oluştur", exact: true })
    .click();
  await expect(page.locator("main [role=status]")).toContainText(
    "Katalog düzenlemesi kaydedildi.",
  );
  await page.goto(origin + "/tr/products/prod_fixture");
  const membership = page.locator("#product-taxonomy");
  await membership
    .locator("[name=collection_id]")
    .selectOption("pcol_fixture1");
  await membership.locator("[name=category_ids][value=pcat_created]").check();
  await membership.locator("[name=confirm]").check();
  await membership
    .getByRole("button", { name: "Ürün üyeliklerini kaydet", exact: true })
    .click();
  await expect(page).toHaveURL(/\/tr\/products\/prod_fixture\?taxonomy=saved/);
  await expect(page.locator("#product-taxonomy [role=status]")).toContainText(
    "Katalog düzenlemesi kaydedildi.",
  );
  await expect(
    page.locator("#product-taxonomy [name=category_ids][value=pcat_fixture]"),
  ).toBeChecked();
  await expect(
    page.locator("#product-taxonomy [name=category_ids][value=pcat_created]"),
  ).toBeChecked();
  const commands = JSON.parse(
    await readFile(resolve(temp, "taxonomy-commands.json"), "utf8"),
  );
  assert.deepEqual(
    commands.map((c) => c.operation),
    ["create", "update", "delete", "create", "assign"],
  );
  assert.equal(commands[3].parent_category_id, "pcat_fixture");
  assert.equal(commands[3].is_internal, true);
  assert.equal(commands[3].is_active, false);
  assert.deepEqual([...commands[4].category_ids].sort(), [
    "pcat_created",
    "pcat_fixture",
  ]);
  for (const locale of ["en", "ar"]) {
    await page.goto(origin + `/${locale}/taxonomy`);
    await expect(page.locator("h1")).toContainText(
      locale === "ar" ? "المجموعات والتصنيفات" : "Collections & categories",
    );
  }
  // Saudi document intake is explicitly not a legal invoice, in every merchant language.
  for (const locale of ["en", "ar", "tr"]) {
    const title =
      locale === "ar"
        ? "مستندات الطلبات السعودية"
        : locale === "tr"
          ? "Suudi Arabistan sipariş belgeleri"
          : "Saudi order documents";
    await page.goto(`${origin}/${locale}/orders`);
    await page.getByRole("link", { name: title, exact: true }).click();
    await expect(page.locator("h1")).toHaveText(title);
    await expect(page.locator("main")).toContainText("22.00 SAR");
    await expect(page.locator("main")).toContainText("sod_invoice");
    assert.equal(await page.locator("main section").count(), 3);
    const legalWarning =
      locale === "ar"
        ? "إصدار الفواتير الفعلية غير متاح"
        : locale === "tr"
          ? "Gerçek fatura düzenleme kullanılamıyor"
          : "Production invoice issuance is not available";
    await expect(page.locator("main").getByRole("alert")).toContainText(
      legalWarning,
    );
    await context.addCookies([
      { name: "fixture-fiscal-documents", value: "disabled", url: origin },
    ]);
    await page.reload();
    await expect(page.locator("main section")).toHaveCount(0);
    await context.addCookies([
      { name: "fixture-fiscal-documents", value: "unavailable", url: origin },
    ]);
    await page.reload();
    await expect(page.locator("main").getByRole("alert")).toBeVisible();
    await context.clearCookies({ name: "fixture-fiscal-documents" });
  }
  // Production fiscal UI uses synthetic admin only; cryptographic/SQL workflows have separate SDK integration.
  for (const locale of ["en", "ar", "tr"]) {
    await page.goto(`${origin}/${locale}/settings/invoicing/production`);
    await expect(page.locator("h1")).toHaveText(
      locale === "ar"
        ? "الفوترة السعودية الفعلية"
        : locale === "tr"
          ? "Suudi Arabistan gerçek faturalama"
          : "Saudi production invoicing",
    );
    await expect(page.locator("main")).toContainText("SA-0000000001");
    await expect(
      page.locator('main a[href*="/api/merchant/saudi-invoices"]'),
    ).toHaveCount(2);
    for (const mode of ["disabled", "unavailable", "bad"]) {
      await context.addCookies([
        { name: "fixture-production-fiscal", value: mode, url: origin },
      ]);
      await page.reload();
      await expect(page.locator("main form")).toHaveCount(0);
      if (mode !== "disabled")
        await expect(page.locator("main").getByRole("alert")).toBeVisible();
    }
    await context.clearCookies({ name: "fixture-production-fiscal" });
  }
  await page.goto(origin + "/en/settings/invoicing/production");
  await page
    .getByText("Prepare a production signing identity", { exact: true })
    .click();
  const fiscalPrepare = page
    .locator("form")
    .filter({ has: page.locator('input[name="operation"][value="prepare"]') });
  for (const [name, value] of Object.entries({
    seller_name: "Synthetic Saudi Seller",
    seller_vat_number: "310000000000003",
    seller_commercial_registration: "1234567890",
    seller_street: "Synthetic Street",
    seller_building: "1234",
    seller_district: "District",
    seller_city: "Riyadh",
    seller_postal_code: "12345",
    seller_additional_number: "1234",
    common_name: "Synthetic Production EGS",
    organizational_unit: "Branch",
    serial_number: "1-Bubbles|2-1.0|3-synthetic",
    registered_address: "Synthetic Riyadh",
    business_category: "Retail",
    password: "synthetic-password",
  }))
    await fiscalPrepare.locator(`[name="${name}"]`).fill(value);
  await fiscalPrepare.locator('[name="confirmation"]').check();
  await fiscalPrepare
    .getByRole("button", { name: "Confirm", exact: true })
    .click();
  await expect(page).toHaveURL(/result=recorded/);
  const productionCommand = JSON.parse(
    await readFile(
      resolve(temp, "production-fiscal-last-command.json"),
      "utf8",
    ),
  );
  assert.equal(productionCommand.operation, "prepare");
  assert.equal(productionCommand.seller.address.additional_number, "1234");
  assert.equal(
    productionCommand.identity.organization,
    productionCommand.seller.name,
  );
  assert.ok(
    !(await page.locator("main").innerText()).includes("synthetic-password"),
  );
  console.log(
    "PASS production fiscal EN/AR/TR configured/disabled/unavailable/malformed status, standard document withholding, immutable download links and protected CSR setup form. Synthetic admin only; actual SDK/ledger checked separately.",
  );
  // Order recovery: actual routes/actions, synthetic transport including writes whose response is lost.
  for (const locale of ["en", "ar", "tr"]) {
    for (const route of [
      "orders",
      "orders/lifecycle",
      "orders/shipments",
      "orders/reviews",
      "orders/returns",
    ]) {
      await context.addCookies([
        { name: "fixture-fail", value: "1", url: origin },
      ]);
      const response = await page.goto(`${origin}/${locale}/${route}`);
      assert.equal(response.headers()["referrer-policy"], "same-origin");
      assert.ok(response.headers()["cache-control"].includes("no-store"));
      const retry = page.locator("[data-resource-unavailable]").first();
      await expect(retry).toBeVisible();
      await expect(page.locator("form[data-order-mutation]")).toHaveCount(0);
      await context.clearCookies({ name: "fixture-fail" });
      await retry.locator("a").click();
      await expect(page.locator("[data-resource-unavailable]")).toHaveCount(0);
    }
    await writeFile(
      resolve(temp, "delivery-state.json"),
      JSON.stringify({ delivered_at: null }),
    );
    await page.goto(`${origin}/${locale}/orders/lifecycle`);
    await context.addCookies([
      { name: "fixture-order-save", value: "slow", url: origin },
    ]);
    await page.locator("[name=password]").fill("wrong");
    await page.locator("[name=confirmation]").check();
    await page.locator("main form button").click();
    await expect(page.locator("[data-order-pending=true]")).toBeVisible();
    await expect(page.locator("[name=password]")).toBeDisabled();
    await expect(page.locator("[name=confirmation]")).toBeDisabled();
    await expect(
      page.locator("[data-order-outcome=check-history]"),
    ).toBeVisible();
    await expect(page.locator("[data-order-outcome]")).toBeFocused();
    await expect(page.locator("[name=password]")).toHaveValue("");
    await expect(page.locator("[name=confirmation]")).not.toBeChecked();
    await context.addCookies([
      { name: "fixture-order-save", value: "uncertain", url: origin },
    ]);
    await page.locator("[name=password]").fill("synthetic-owner");
    await page.locator("[name=confirmation]").check();
    await page.locator("main form button").click();
    await expect(
      page.locator("[data-order-outcome=check-history]"),
    ).toBeVisible();
    await expect(page.locator("main time")).toBeVisible();
    await expect(page.locator("main form")).toHaveCount(0);
    await expect(page.locator("[data-order-outcome]")).toBeFocused();
    await page.locator("[data-order-outcome] a").click();
    await expect(page.locator("[data-order-outcome]")).toHaveCount(0);
    await expect(page.locator("main time")).toBeVisible();
    await writeFile(
      resolve(temp, "partial-state.json"),
      JSON.stringify({ shipped: 0 }),
    );
    await page.goto(`${origin}/${locale}/orders/shipments`);
    await page.locator("[name=quantity]").fill("1");
    await page.locator("[name=password]").fill("synthetic-owner");
    await page.locator("[name=confirmation]").check();
    await page.locator("main form button").click();
    await expect(
      page.locator("[data-order-outcome=check-history]"),
    ).toBeVisible();
    await expect(page.locator("[name=quantity]")).toHaveAttribute("max", "1");
    await expect(page.locator("[name=password]")).toHaveValue("");
    await expect(page.locator("[name=confirmation]")).not.toBeChecked();
    assert.equal(
      JSON.parse(await readFile(resolve(temp, "partial-state.json"), "utf8"))
        .shipped,
      1,
    );
    await writeFile(
      resolve(temp, "return-state.json"),
      JSON.stringify({
        events: [
          {
            id: "mret_" + "a".repeat(64),
            request_id: "a".repeat(32),
            action: "inspect",
            items: [
              {
                line_item_id: "ordli_returnFixture",
                quantity: 2,
                restockable: 1,
                damaged: 1,
              },
            ],
            created_at: "2026-12-09T00:00:00Z",
          },
        ],
        restocks: [],
        financial: true,
      }),
    );
    await page.goto(`${origin}/${locale}/orders/returns`);
    let stock = page.locator("[data-return-restock]");
    await stock.locator("[name=password]").fill("synthetic-owner");
    await stock.locator("[name=confirmation]").check();
    await stock.locator("button").click();
    await expect(
      page.locator("[data-order-outcome=check-history]"),
    ).toBeVisible();
    await expect(page.locator("[data-return-restock]")).toHaveCount(0);
    assert.equal(
      JSON.parse(await readFile(resolve(temp, "return-state.json"), "utf8"))
        .restocks.length,
      1,
    );
    await page.locator("[data-partial-refund-preview]").click();
    let refund = page.locator("[data-partial-refund-execute]");
    await refund.locator("[name=password]").fill("synthetic-owner");
    await refund.locator("[name=confirmation]").check();
    await refund.locator("button").click();
    await expect(
      page.locator("[data-order-outcome=check-history]"),
    ).toBeVisible();
    await expect(page.locator("[data-partial-refund-execute]")).toHaveCount(0);
    await expect(page.locator("[data-partial-refund-reconcile]")).toHaveCount(
      1,
    );
    assert.equal(
      JSON.parse(await readFile(resolve(temp, "return-state.json"), "utf8"))
        .partial_refunds.length,
      1,
    );
    await context.clearCookies({ name: "fixture-order-save" });
    refund = page.locator("[data-partial-refund-reconcile]");
    await expect(refund.locator("[name=password]")).toHaveValue("");
    await refund.locator("[name=password]").fill("synthetic-owner");
    await refund.locator("[name=confirmation]").check();
    await refund.locator("button").click();
    await expect(page.locator("[data-order-outcome=confirmed]")).toBeVisible();
    await page.goto(`${origin}/${locale}/orders/shipments?result=reload`);
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        `${locale} order feedback overflow ${width}`,
      );
    }
    const orderAxe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      orderAxe.violations.map((v) => ({
        id: v.id,
        targets: v.nodes.map((n) => n.target),
      })),
      [],
    );
  }
  console.log(
    "PASS order EN/AR/TR read retry, private/same-origin headers, pending fieldsets, focused uncertain outcomes, credentials/confirmation reset and committed-but-lost delivery/shipment/restock/refund responses with status-only reconciliation; synthetic admin only",
  );
  for (const locale of ["en", "ar", "tr"]) {
    await writeFile(
      resolve(temp, "delivery-state.json"),
      JSON.stringify({ delivered_at: null }),
    );
    await page.goto(origin + `/${locale}/orders/lifecycle`);
    const stale = await context.newPage();
    await stale.goto(page.url());
    await page.locator("[name=password]").fill("wrong");
    await page.locator("[name=confirmation]").check();
    await page.locator("main form button").click();
    await expect(page).toHaveURL(/result=reload/);
    await expect(page.locator("main form")).toHaveCount(1);
    await page.locator("[name=password]").fill("synthetic-owner");
    await page.locator("[name=confirmation]").check();
    await page.locator("main form button").click();
    await expect(page).toHaveURL(/result=delivered/);
    await expect(page.locator("main time")).toBeVisible();
    await expect(page.locator("main form")).toHaveCount(0);
    await stale.locator("[name=password]").fill("synthetic-owner");
    await stale.locator("[name=confirmation]").check();
    await stale.locator("main form button").click();
    await expect(stale).toHaveURL(/result=reload/);
    await stale.close();
  }
  for (const locale of ["en", "ar", "tr"]) {
    await writeFile(
      resolve(temp, "partial-state.json"),
      JSON.stringify({ shipped: 0 }),
    );
    await page.goto(origin + `/${locale}/orders/shipments`);
    const stale = await context.newPage();
    await stale.goto(page.url());
    await page.locator("[name=quantity]").fill("1");
    await page.locator("[name=password]").fill("wrong");
    await page.locator("[name=confirmation]").check();
    await page.locator("main form button").click();
    await expect(page).toHaveURL(/result=reload/);
    await expect(page.locator("[name=quantity]")).toHaveAttribute("max", "2");
    await page.locator("[name=quantity]").fill("1");
    await page.locator("[name=password]").fill("synthetic-owner");
    await page.locator("[name=confirmation]").check();
    await page.locator("main form button").click();
    await expect(page).toHaveURL(/result=shipped/);
    await expect(page.locator("[name=quantity]")).toHaveAttribute("max", "1");
    await page.locator("[name=quantity]").fill("1");
    await expect(page.locator("[data-order-outcome=confirmed]")).toHaveCount(0);
    await stale.locator("[name=quantity]").fill("1");
    await stale.locator("[name=password]").fill("synthetic-owner");
    await stale.locator("[name=confirmation]").check();
    await stale.locator("main form button").click();
    await expect(stale).toHaveURL(/result=reload/);
    await stale.close();
    await page.locator("[name=quantity]").fill("1");
    await page.locator("[name=password]").fill("synthetic-owner");
    await page.locator("[name=confirmation]").check();
    await page.locator("main form button").click();
    await expect(page.locator("main form")).toHaveCount(0);
  }
  for (const locale of ["en", "ar", "tr"]) {
    await writeFile(
      resolve(temp, "return-state.json"),
      JSON.stringify({ events: [], restocks: [] }),
    );
    await page.goto(origin + `/${locale}/orders/returns`);
    let form = page.locator("main form").first();
    await form.locator("[name=quantity]").fill("2");
    await form.locator("[name=password]").fill("wrong");
    await form.locator("[name=confirmation]").check();
    await form.locator("button").click();
    await expect(page).toHaveURL(/result=reload/);
    form = page.locator("main form").first();
    await form.locator("[name=quantity]").fill("2");
    await form.locator("[name=password]").fill("synthetic-owner");
    await form.locator("[name=confirmation]").check();
    await form.locator("button").click();
    await expect(page).toHaveURL(/result=saved/);
    const stale = await context.newPage();
    await stale.goto(page.url());
    form = page
      .locator("main form")
      .filter({ has: page.locator("select[name=action]") });
    await form.locator("[name=password]").fill("synthetic-owner");
    await form.locator("[name=confirmation]").check();
    await form.locator("button").click();
    await expect(
      page.locator("[name=restockable_ordli_returnFixture]"),
    ).toHaveCount(1);
    const staleForm = stale
      .locator("main form")
      .filter({ has: stale.locator("select[name=action]") });
    await staleForm.locator("[name=password]").fill("synthetic-owner");
    await staleForm.locator("[name=confirmation]").check();
    await staleForm.locator("button").click();
    await expect(stale).toHaveURL(/result=reload/);
    await stale.close();
    form = page
      .locator("main form")
      .filter({ has: page.locator("[name=restockable_ordli_returnFixture]") });
    await form.locator("[name=restockable_ordli_returnFixture]").fill("1");
    await form.locator("[name=damaged_ordli_returnFixture]").fill("1");
    await form.locator("[name=password]").fill("synthetic-owner");
    await form.locator("[name=confirmation]").check();
    await form.locator("button").click();
    await page.locator("[data-partial-refund-preview]").click();
    await expect(page.locator("[data-refund-preview-amount]")).toHaveText(
      "22.00 TRY",
    );
    await expect(page.locator("[data-partial-refund-execute]")).toHaveCount(0);
    await page.locator("[name=refund_shipping]").check();
    await page.locator("form[method=get] button").click();
    await expect(page.locator("[data-refund-preview-amount]")).toHaveText(
      "25.00 TRY",
    );
    await expect(page.locator("[data-refund-preview-shipping]")).toHaveText(
      "3.00 TRY",
    );
    await expect(page.locator("[data-refund-rounding]")).toBeVisible();
    await page.locator("[name=refund_shipping]").uncheck();
    await page.locator("form[method=get] button").click();
    await expect(page.locator("[data-refund-preview-amount]")).toHaveText(
      "22.00 TRY",
    );
    await page.goto(new URL(`/${locale}/orders/returns`, page.url()).href);
    form = page.locator("[data-return-restock]");
    await expect(form).toHaveCount(1);
    await form.locator("[name=password]").fill("synthetic-owner");
    await form.locator("[name=confirmation]").check();
    await form.locator("button").click();
    await expect(page).toHaveURL(/result=restocked/);
    await expect(page.locator("[data-order-outcome=confirmed]")).toBeVisible();
    await expect(page.locator("[data-return-restock]")).toHaveCount(0);
    await expect(page.locator("main [role=status]").last()).toContainText(
      { en: "Restocked", tr: "Stoklandı", ar: "تمت إعادة التخزين" }[locale],
    );
    const financialState = JSON.parse(
      await readFile(resolve(temp, "return-state.json"), "utf8"),
    );
    financialState.financial = true;
    await writeFile(
      resolve(temp, "return-state.json"),
      JSON.stringify(financialState),
    );
    await page.locator("[data-partial-refund-preview]").click();
    let money = page.locator("[data-partial-refund-execute]");
    await money.locator("[name=password]").fill("wrong");
    await money.locator("[name=confirmation]").check();
    await money.locator("button").click();
    await expect(page).toHaveURL(/result=refund_status/);
    await page.locator("[data-partial-refund-preview]").click();
    const staleMoney = await context.newPage();
    await staleMoney.goto(page.url());
    money = page.locator("[data-partial-refund-execute]");
    await money.locator("[name=password]").fill("synthetic-owner");
    await money.locator("[name=confirmation]").check();
    await money.locator("button").click();
    await expect(page.locator("[data-partial-refund-reconcile]")).toHaveCount(
      1,
    );
    const staleMoneyForm = staleMoney.locator("[data-partial-refund-execute]");
    await staleMoneyForm.locator("[name=password]").fill("synthetic-owner");
    await staleMoneyForm.locator("[name=confirmation]").check();
    await staleMoneyForm.locator("button").click();
    await expect(staleMoney).toHaveURL(/result=refund_status/);
    await staleMoney.close();
    money = page.locator("[data-partial-refund-reconcile]");
    await money.locator("[name=password]").fill("synthetic-owner");
    await money.locator("[name=confirmation]").check();
    await money.locator("button").click();
    await expect(page).toHaveURL(/result=refund_finished/);
    await expect(page.locator("[data-partial-refund-reconcile]")).toHaveCount(
      0,
    );
    assert.equal(
      JSON.parse(await readFile(resolve(temp, "return-state.json"), "utf8"))
        .partial_refunds.length,
      1,
    );
  }
  for (const locale of ["en", "ar", "tr"])
    for (const [gateway, name, sequential] of [
      ["pp_iyzico_iyzico", "iyzico", false],
      ["pp_moyasar_moyasar", "Moyasar", false],
      ["pp_moyasar_moyasar", "Moyasar", true],
    ]) {
      await writeFile(
        resolve(temp, "return-state.json"),
        JSON.stringify({
          events: [
            {
              id: "mret_" + "a".repeat(64),
              request_id: "a".repeat(32),
              action: "inspect",
              items: [
                {
                  line_item_id: "ordli_returnFixture",
                  quantity: 2,
                  restockable: 0,
                  damaged: 2,
                },
              ],
              created_at: "2026-12-09T00:00:00Z",
            },
          ],
          restocks: [],
          financial: true,
          gateway,
          sequential,
        }),
      );
      await page.goto(
        origin +
          `/${locale}/orders/returns/refund-preview?order_id=order_returnFixture&inspection_id=mret_` +
          "a".repeat(64),
      );
      await expect(
        page.locator("[data-partial-refund-provider]"),
      ).toContainText(String(name));
      if (sequential) {
        await expect(
          page.locator("[data-moyasar-sequential-limit]"),
        ).toBeVisible();
        await expect(page.locator("[data-regional-refund-limit]")).toHaveCount(
          0,
        );
      } else
        await expect(
          page.locator("[data-regional-refund-limit]"),
        ).toBeVisible();
      let form = page.locator("[data-partial-refund-execute]");
      await form.locator("[name=password]").fill("synthetic-owner");
      await form.locator("[name=confirmation]").check();
      await form.locator("button").click();
      await expect(page).toHaveURL(/result=refund_status/);
      form = page.locator("[data-partial-refund-reconcile]");
      await form.locator("[name=password]").fill("synthetic-owner");
      await form.locator("[name=confirmation]").check();
      await form.locator("button").click();
      await expect(page).toHaveURL(/result=refund_finished/);
    }
  for (const locale of ["en", "ar", "tr"]) {
    await writeFile(
      resolve(temp, "review-state.json"),
      JSON.stringify({ events: [], financial: false }),
    );
    await page.goto(origin + `/${locale}/orders/reviews`);
    const stale = await context.newPage();
    await stale.goto(page.url());
    await page.locator("[name=reason]").selectOption("provider_followup");
    await page.locator("[name=password]").fill("wrong");
    await page.locator("[name=confirmation]").check();
    await page.locator("main form button").click();
    await expect(page).toHaveURL(/result=reload/);
    await expect(page.locator("main form")).toHaveCount(1);
    await page.locator("[name=reason]").selectOption("provider_followup");
    await page.locator("[name=password]").fill("synthetic-owner");
    await page.locator("[name=confirmation]").check();
    await page.locator("main form button").click();
    await expect(page).toHaveURL(/result=recorded/);
    await expect(page.locator("[name=reason] option")).toHaveCount(2);
    await stale.locator("[name=password]").fill("synthetic-owner");
    await stale.locator("[name=confirmation]").check();
    await stale.locator("main form button").click();
    await expect(stale).toHaveURL(/result=reload/);
    await stale.close();
    await page.locator("[name=reason]").selectOption("request_withdrawn");
    await page.locator("[name=password]").fill("synthetic-owner");
    await page.locator("[name=confirmation]").check();
    await page.locator("main form button").click();
    await expect(page.locator("main form")).toHaveCount(0);
    await expect(page.locator(".m-review-record ul li")).toHaveCount(2);
  }
  await writeFile(
    resolve(temp, "review-state.json"),
    JSON.stringify({ events: [], financial: true }),
  );
  await page.goto(origin + "/tr/orders/reviews");
  await expect(page.locator("[name=reason] option")).toHaveCount(2);
  await expect(
    page.locator("[name=reason] option[value=request_withdrawn]"),
  ).toHaveCount(0);
  const missing = await page.goto(origin + "/tr/blog/invalid!");
  assert.equal(missing.status(), 404);
  await expect(page.locator("h1")).toContainText("Sayfa bulunamadı");
  await expect(
    page.getByRole("link", { name: "Yönetim paneline dön", exact: true }),
  ).toHaveAttribute("href", "/tr");
  await page.goto(origin + "/tr/settings");
  await page.locator("[name=name_en]").fill("Unchanged source language");
  await page
    .getByRole("button", { name: "Mağaza markasını kaydet", exact: true })
    .click();
  await expect(
    page.locator("p[role=status]").filter({ hasText: "Ayarlar kaydedildi." }),
  ).toContainText("Ayarlar kaydedildi.");
  await expect(page.locator("[name=name_en]")).toHaveValue(
    "Unchanged source language",
  );
  assert.equal(new URL(page.url()).pathname, "/tr/settings");
  await page.goto(origin + "/tr/products?q=ÇİLEK");
  await page.getByRole("button", { name: "Uygula", exact: true }).click();
  await expect(page).toHaveURL(/\/tr\/products/);
  for (const locale of ["en", "ar"]) {
    await page.goto(origin + `/${locale}/customers`);
    await expect(page.locator("html")).toHaveAttribute(
      "dir",
      locale === "ar" ? "rtl" : "ltr",
    );
    await expect(page.locator("h1")).toContainText(
      locale === "ar" ? "العملاء" : "Customers",
    );
  }
  await context.addCookies([{ name: "fixture-fail", value: "1", url: origin }]);
  for (const path of [
    "products",
    "customers",
    "shipping",
    "commerce",
    "reports/jobs",
    "taxonomy",
  ]) {
    await page.goto(origin + "/tr/" + path);
    await expect(page.locator("main [role=alert]").first()).toBeVisible();
  }
  await context.clearCookies();
  await page.goto(origin + "/tr/forgot-password");
  await page.locator("[name=email]").fill("fixture@example.test");
  await page
    .getByRole("button", { name: "Sıfırlama bağlantısı gönder", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Hesap uygunsa");
  assert.equal(authRequests.length, 1);
  assert.equal(authRequests[0].body.locale, "tr");
  assert.equal(
    authRequests[0].path,
    "/integrations/merchant-auth/reset/request",
  );
  assert.equal(authRequests[0].bridge, env.MERCHANT_AUTH_BRIDGE_SECRET);
  await context.addCookies([
    {
      name: "bubbles-merchant",
      value: "synthetic-session-not-real",
      url: origin,
    },
  ]);
  await page.goto(origin + "/tr/security");
  await page
    .getByRole("button", { name: "Doğrulama bağlantısı gönder", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("İstek kabul edildi");
  assert.equal(authRequests.length, 2);
  assert.equal(authRequests[1].path, "/admin/merchant-security");
  assert.equal(authRequests[1].body.locale, "tr");
  assert.equal(
    authRequests[1].authorization,
    "Bearer synthetic-session-not-real",
  );
  await page.goto(origin + "/tr/reset-password#token=do-not-transfer");
  await expect(page).toHaveURL(/\/tr\/reset-password$/);
  await expect(
    page.getByRole("link", { name: "English", exact: true }),
  ).not.toHaveAttribute("href", /token|do-not-transfer/);
  assert.equal(authRequests.length, 2); // GET/locale switching never submits reset token.
  // Actual merchant HTTP routes and installed Next runtime; only native upstream/auth admission are synthetic.
  for (const route of [
    "/api/merchant/product-imports/download?template=csv",
    "/api/merchant/product-imports/download?template=tr-csv",
    "/api/merchant/product-imports/download?reference=1",
    "/api/merchant/reports?format=csv",
    "/api/merchant/products/export",
  ]) {
    const before = privateRequests.length;
    const denied = await context.request.get(origin + route, {
      headers: { "sec-fetch-site": "cross-site" },
    });
    assert.equal(denied.status(), 403);
    assert.equal(privateRequests.length, before);
    privateFileMode = "wrong-type";
    const bad = await context.request.get(origin + route);
    assert.equal(bad.status(), 503);
    assert.ok(!(await bad.text()).includes("UPSTREAM_PRIVATE_SENTINEL"));
    privateFileMode = "ok";
    const file = await context.request.get(origin + route);
    assert.equal(file.status(), 200);
    assert.equal(file.headers()["cross-origin-resource-policy"], "same-origin");
    assert.equal(file.headers()["referrer-policy"], "no-referrer");
    assert.equal(file.headers()["cache-control"], "private, no-store");
    assert.equal(
      (await file.body()).compare(
        Buffer.from("\uFEFFtitle,quantity\r\nÇilek,2\r\n"),
      ),
      0,
    );
  }
  const spreadsheet = await context.request.get(
    origin + "/api/merchant/product-imports/download?template=tr-xlsx",
  );
  assert.equal(spreadsheet.status(), 200);
  assert.equal(
    (await spreadsheet.body()).compare(Buffer.from([80, 75, 3, 4, 0, 1, 2, 3])),
    0,
  );
  for (const suppliedOrigin of [
    undefined,
    "null",
    "https://sibling.example.test",
  ]) {
    const before = privateRequests.length;
    const r = await context.request.post(
      origin + "/api/merchant/policy-documents?format=txt",
      {
        headers: {
          "content-type": "application/octet-stream",
          ...(suppliedOrigin ? { origin: suppliedOrigin } : {}),
        },
        data: "Synthetic policy upload",
      },
    );
    assert.equal(r.status(), 403);
    assert.equal(privateRequests.length, before);
  }
  await page.goto(origin + "/tr/content");
  const upload = await page.evaluate(async () => {
    const r = await fetch("/api/merchant/policy-documents?format=txt", {
      method: "POST",
      headers: { "content-type": "application/octet-stream" },
      body: "Synthetic policy upload",
    });
    return {
      status: r.status,
      data: await r.json(),
      corp: r.headers.get("cross-origin-resource-policy"),
    };
  });
  assert.deepEqual(upload, {
    status: 200,
    data: { text: "Synthetic extracted policy" },
    corp: "same-origin",
  });
  for (const [body, type, status] of [
    ["x".repeat(4097), "application/x-www-form-urlencoded", 413],
    [
      "email=one%40example.test&email=two%40example.test&password=NEVER_ECHO",
      "application/x-www-form-urlencoded",
      400,
    ],
    ["email=one", "application/x-www-form-urlencoded-extra", 415],
  ]) {
    const r = await context.request.post(origin + "/api/merchant/login", {
      headers: { origin, "content-type": type },
      data: body,
      maxRedirects: 0,
    });
    assert.equal(r.status(), status);
    assert.equal(r.headers()["cache-control"], "private, no-store");
    assert.ok(!(await r.text()).includes("NEVER_ECHO"));
  }
  const authBoundaryBefore = authRequests.length;
  for (const foreign of [
    origin.replace("http:", "https:"),
    "https://foreign.test",
  ]) {
    const r = await context.request.post(origin + "/api/merchant/login", {
      headers: {
        origin: foreign,
        "content-type": "application/x-www-form-urlencoded",
        "x-forwarded-host": new URL(foreign).host,
        "x-forwarded-proto": new URL(foreign).protocol.slice(0, -1),
      },
      data: "email=one",
      maxRedirects: 0,
    });
    assert.equal(r.status(), 403);
    assert.equal(r.headers()["cross-origin-resource-policy"], "same-origin");
  }
  for (const action of ["__proto__", "constructor", "toString"]) {
    const r = await context.request.post(
      origin + "/api/merchant/security/" + action,
      {
        headers: { origin },
        data: {},
      },
    );
    assert.equal(r.status(), 404);
    assert.equal(r.headers()["cache-control"], "private, no-store");
  }
  for (const [body, type, status] of [
    ["x".repeat(6145), "application/json", 413],
    ['{"email":"one@example.test"}', "application/json-extra", 415],
    [
      '{"email":"one@example.test","authorization":"NEVER_ECHO"}',
      "application/json",
      400,
    ],
  ]) {
    const r = await context.request.post(
      origin + "/api/merchant/security/reset-request",
      {
        headers: { origin, "content-type": type },
        data: body,
      },
    );
    assert.equal(r.status(), status);
    assert.equal(r.headers()["cross-origin-resource-policy"], "same-origin");
    assert.ok(!(await r.text()).includes("NEVER_ECHO"));
  }
  assert.equal(authRequests.length, authBoundaryBefore);
  const resetContext = await browser.newContext();
  await resetContext.addCookies([
    {
      name: "bubbles-merchant",
      value: "synthetic-session-not-real",
      url: origin,
    },
  ]);
  const resetResult = await resetContext.request.post(
    origin + "/api/merchant/security/reset-confirm",
    {
      headers: { origin },
      data: {
        token: "SYNTHETIC_RESET_TOKEN",
        password: "SYNTHETIC_PASSWORD_123",
      },
    },
  );
  assert.equal(resetResult.status(), 200);
  assert.equal(resetResult.headers()["cache-control"], "private, no-store");
  assert.equal(
    (await resetContext.cookies()).some(
      (cookie) => cookie.name === "bubbles-merchant",
    ),
    false,
  );
  assert.equal(
    authRequests.at(-1).path,
    "/integrations/merchant-auth/reset/confirm",
  );
  assert.equal(
    authRequests.at(-1).authorization,
    "Bearer SYNTHETIC_RESET_TOKEN",
  );
  assert.deepEqual(authRequests.at(-1).body, {
    password: "SYNTHETIC_PASSWORD_123",
  });
  await resetContext.close();
  console.log(
    "PASS actual sign-in/recovery boundaries: configured complete Origin cannot be overridden by forwarded headers; bounded JSON/type/field/action refusal, fixed reset transport and successful session-cookie removal. Synthetic native upstream only.",
  );
  const noCookie = await browser.newContext();
  assert.equal(
    (
      await noCookie.request.get(origin + "/api/merchant/products/export")
    ).status(),
    401,
  );
  await noCookie.close();
  console.log(
    "PASS actual merchant HTTP routes: private CSV/template/XLSX byte preservation, wrong-MIME/cross-site/anonymous refusal, strict policy Origin with browser upload, bounded/duplicate login errors; synthetic native upstream only",
  );
  const nojs = await browser.newContext({
    javaScriptEnabled: false,
    locale: "tr-TR",
  });
  const p = await nojs.newPage();
  await nojs.addCookies([
    { name: "fixture-list-case", value: "empty", url: origin },
  ]);
  await p.goto(origin + "/tr/customers?q=missing&account=guest");
  await p.locator('[data-list-state="filtered"] a').click();
  await expect(p).toHaveURL(origin + "/tr/customers");
  await expect(p.locator('[data-list-state="empty"]')).toBeVisible();
  await nojs.clearCookies({ name: "fixture-list-case" });

  await p.goto(origin + "/tr/customers");
  await p.locator("[name=q]").fill("Çağrı");
  await p.getByRole("button", { name: "Ara", exact: true }).click();
  await expect(p).toHaveURL(/\/tr\/customers\?/);
  await expect(
    p.getByRole("link", { name: "Çağrı Şen ıİşğçöü", exact: true }),
  ).toBeVisible();
  await writeFile(
    resolve(temp, "delivery-state.json"),
    JSON.stringify({ delivered_at: null }),
  );
  await nojs.addCookies([
    { name: "fixture-order-save", value: "rejected", url: origin },
  ]);
  await p.goto(origin + "/tr/orders");
  let orderRequest = p
    .locator("main form")
    .filter({ has: p.locator("select[name=kind]") });
  await orderRequest.locator("[name=password]").fill("synthetic-owner");
  await orderRequest.locator("[name=confirmation]").check();
  await orderRequest.locator("button").click();
  await expect(p.locator("[data-order-outcome=check-history]")).toBeVisible();
  await expect(p.locator("select[name=kind]")).toBeVisible();
  await p.goto(origin + "/tr/orders/returns");
  let returnRequest = p
    .locator("main form")
    .filter({ has: p.locator("select[name=line_item_id]") });
  await returnRequest.locator("[name=quantity]").fill("1");
  await returnRequest.locator("[name=password]").fill("synthetic-owner");
  await returnRequest.locator("[name=confirmation]").check();
  await returnRequest.locator("button").click();
  await expect(p.locator("[data-order-outcome=check-history]")).toBeVisible();
  await expect(p.locator("select[name=line_item_id]")).toBeVisible();
  await nojs.clearCookies({ name: "fixture-order-save" });
  await p.goto(origin + "/tr/orders/lifecycle");
  await p.locator("[name=password]").fill("synthetic-owner");
  await p.locator("[name=confirmation]").check();
  await p.locator("main form button").click();
  await expect(p).toHaveURL(/result=delivered/);
  await expect(p.locator("main time")).toBeVisible();
  await writeFile(
    resolve(temp, "partial-state.json"),
    JSON.stringify({ shipped: 0 }),
  );
  await p.goto(origin + "/tr/orders/shipments");
  await p.locator("[name=quantity]").fill("1");
  await p.locator("[name=password]").fill("synthetic-owner");
  await p.locator("[name=confirmation]").check();
  await p.locator("main form button").click();
  await expect(p).toHaveURL(/result=shipped/);
  await expect(p.locator("[name=quantity]")).toHaveAttribute("max", "1");
  await writeFile(
    resolve(temp, "review-state.json"),
    JSON.stringify({ events: [], financial: false }),
  );
  await p.goto(origin + "/tr/orders/reviews");
  await p.locator("[name=password]").fill("synthetic-owner");
  await p.locator("[name=confirmation]").check();
  await p.locator("main form button").click();
  await expect(p).toHaveURL(/result=recorded/);
  await expect(p.locator("main form")).toHaveCount(0);
  await writeFile(
    resolve(temp, "return-state.json"),
    JSON.stringify({
      events: [
        {
          id: "mret_" + "a".repeat(64),
          request_id: "a".repeat(32),
          action: "inspect",
          items: [
            {
              line_item_id: "ordli_returnFixture",
              quantity: 2,
              restockable: 1,
              damaged: 1,
            },
          ],
          created_at: "2026-12-09T00:00:00Z",
        },
      ],
      restocks: [],
      financial: true,
    }),
  );
  await p.goto(
    origin +
      "/tr/orders/returns/refund-preview?order_id=order_returnFixture&inspection_id=mret_" +
      "a".repeat(64),
  );
  await p
    .locator("[data-partial-refund-execute] [name=password]")
    .fill("synthetic-owner");
  await p.locator("[data-partial-refund-execute] [name=confirmation]").check();
  await p.locator("[data-partial-refund-execute] button").click();
  await expect(p.locator("[data-partial-refund-reconcile]")).toHaveCount(1);
  await p
    .locator("[data-partial-refund-reconcile] [name=password]")
    .fill("synthetic-owner");
  await p
    .locator("[data-partial-refund-reconcile] [name=confirmation]")
    .check();
  await p.locator("[data-partial-refund-reconcile] button").click();
  await expect(p).toHaveURL(/result=refund_finished/);
  // Actual product save actions and form state; only native admin transport is synthetic.
  for (const locale of ["en", "ar", "tr"]) {
    await context.addCookies([
      { name: "fixture-product-editor", value: "rejected", url: origin },
    ]);
    await page.goto(`${origin}/${locale}/products/new`);
    let editor = page.locator(".m-product-form");
    for (const [name, value] of Object.entries({
      title_ar: "صابون جديد",
      title_en: `New product ${locale}`,
      handle: "Bad Handle",
      description_en: "Keep my unsaved description",
      sku: "NEW_SOAP",
      price: "19.95",
    }))
      await editor.locator(`[name=${name}]`).fill(value);
    await editor.locator("[name=image]").setInputFiles({
      name: "photo.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jBvQAAAAASUVORK5CYII=",
        "base64",
      ),
    });
    await editor.evaluate((form) => (form.noValidate = true));
    await editor.locator('button[type="submit"]').click();
    await expect(editor.locator("[data-product-save-error]")).toBeVisible();
    await expect(editor.locator("[name=handle]")).toHaveValue("Bad Handle");
    await expect(editor.locator("[name=handle]")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await expect(editor.locator("[name=description_en]")).toHaveValue(
      "Keep my unsaved description",
    );
    assert.equal(
      await page.evaluate(() =>
        document.activeElement.hasAttribute("data-product-save-error"),
      ),
      true,
    );
    assert.equal(await editor.locator("[name=image]").inputValue(), "");
    await editor.locator("[name=handle]").fill(`new-product-${locale}`);
    await editor.locator('button[type="submit"]').click();
    await expect(editor.locator("[name=handle]")).toHaveValue(
      `new-product-${locale}`,
    );
    await expect(editor.locator("[data-product-save-error]")).toBeVisible();
    await context.addCookies([
      { name: "fixture-product-editor", value: "uncertain", url: origin },
    ]);
    await editor.locator('button[type="submit"]').click();
    await expect(editor.locator("[data-product-save-error]")).toContainText(
      locale === "en"
        ? "could not be confirmed"
        : locale === "ar"
          ? "تعذر تأكيد"
          : "doğrulanamadı",
    );
    assert.ok(new URL(page.url()).pathname.endsWith("/products/new"));
    const saved = JSON.parse(
      await readFile(resolve(temp, "product-editor-state.json"), "utf8"),
    );
    assert.equal(saved.status, "draft");
    assert.equal(saved.metadata.title_en, `New product ${locale}`);
    await context.addCookies([
      { name: "fixture-product-editor", value: "success", url: origin },
    ]);
    await page.goto(`${origin}/${locale}/products/prod_created`);
    editor = page.locator(".m-product-form");
    await expect(editor.locator("[name=title_en]")).toHaveValue(
      `New product ${locale}`,
    );
    await editor.locator("[name=title_en]").fill(`Edited product ${locale}`);
    await editor.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/saved=updated/);
    await expect(page.locator("[data-product-saved]")).toBeVisible();
    await context.addCookies([
      { name: "fixture-product-editor", value: "rejected", url: origin },
    ]);
    await page
      .locator(".m-product-form [name=title_en]")
      .fill("Rejected edit kept here");
    await page.locator(".m-product-form button").click();
    await expect(page.locator("[data-product-save-error]")).toBeVisible();
    await expect(page.locator("[data-product-saved]")).toHaveCount(0);
    await expect(page.locator(".m-product-form [name=title_en]")).toHaveValue(
      "Rejected edit kept here",
    );
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        `product editor ${locale} ${width}`,
      );
    }
    await expect(page).toHaveTitle(/\S/);
    const editorAxe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    assert.deepEqual(
      editorAxe.violations.map((v) => v.id),
      [],
      `editor error ${locale}`,
    );
    await context.addCookies([
      { name: "fixture-product-editor", value: "success", url: origin },
    ]);
    await page.locator('.m-product-form button[type="submit"]').click();
    await expect(page).toHaveURL(/saved=updated/);
    await expect(page.locator("[data-product-save-error]")).toHaveCount(0);
    await expect(page.locator("[data-product-saved]")).toBeVisible();
    await page.goto(`${origin}/${locale}/products/prod_created`);
    for (const status of ["published", "draft"]) {
      const lifecycle = page.locator(".m-lifecycle form").first();
      await lifecycle.locator("[name=confirm]").check();
      await lifecycle.getByRole("button").click();
      await expect(page).toHaveURL(/saved=status/);
      await expect(page.locator(".m-lifecycle [name=status]")).toHaveValue(
        status === "published" ? "draft" : "published",
      );
      assert.equal(
        JSON.parse(
          await readFile(resolve(temp, "product-editor-state.json"), "utf8"),
        ).status,
        status,
      );
    }
    // Confirmed create also checks that pending UI blocks another submission.
    await context.addCookies([
      { name: "fixture-product-editor", value: "slow", url: origin },
    ]);
    await page.goto(`${origin}/${locale}/products/new`);
    const fresh = page.locator(".m-product-form");
    for (const [name, value] of Object.entries({
      title_ar: "صابون",
      title_en: `Confirmed product ${locale}`,
      handle: `confirmed-${locale}`,
      sku: `CONFIRMED_${locale}`,
      price: "9.95",
    }))
      await fresh.locator(`[name=${name}]`).fill(value);
    await fresh.locator('button[type="submit"]').click({ noWaitAfter: true });
    await expect(fresh.locator("fieldset")).toHaveAttribute("disabled", "");
    await expect(fresh.locator('[name="title_en"]')).toBeDisabled();
    await expect(fresh.locator('button[type="submit"]')).toBeDisabled();
    await expect(page).toHaveURL(/products\/prod_created\?saved=created/);
    await expect(page.locator("[data-product-saved]")).toBeVisible();
    assert.equal(
      JSON.parse(
        await readFile(resolve(temp, "product-editor-state.json"), "utf8"),
      ).status,
      "draft",
    );
  }
  await nojs.addCookies([
    { name: "fixture-product-editor", value: "rejected", url: origin },
  ]);
  await p.goto(origin + "/tr/products/prod_created");
  await expect(p.locator('meta[name="referrer"]')).toHaveAttribute(
    "content",
    "same-origin",
  );
  await p
    .locator(".m-product-form [name=title_en]")
    .fill("No JavaScript edit is kept");
  await p.locator(".m-product-form button").click();
  await expect(p.locator("[data-product-save-error]")).toBeVisible();
  await expect(p.locator(".m-product-form [name=title_en]")).toHaveValue(
    "No JavaScript edit is kept",
  );
  console.log(
    "PASS actual product create/edit validation and rejected/uncertain save preservation, confirmed reopen/edit, publish/withdraw, localized pending/error UI, stale-success removal and no-JavaScript edit; synthetic native transport only",
  );
  await nojs.clearCookies({ name: "fixture-product-editor" });
  await p.goto(origin + "/tr/discounts");
  await expect(p.locator('meta[name="referrer"]')).toHaveAttribute(
    "content",
    "same-origin",
  );
  const offerForm = p.locator("#offer-create");
  await offerForm.locator("[name=code]").fill("RECOVERY");
  await offerForm.locator("[name=percentage]").fill("10");
  await offerForm.locator("[name=confirm]").check();
  await nojs.addCookies([
    { name: "fixture-offer-save", value: "rejected", url: origin },
  ]);
  await offerForm.locator("button[type=submit]").click();
  await expect(offerForm.locator("[data-offer-save-error]")).toBeVisible();
  await expect(offerForm.locator("[name=code]")).toHaveValue("RECOVERY");
  await expect(offerForm.locator("[name=percentage]")).toHaveValue("10");
  await nojs.clearCookies({ name: "fixture-offer-save" });
  await nojs.addCookies([
    { name: "fixture-agent", value: "enabled", url: origin },
  ]);
  await p.goto(origin + "/tr/agents");
  const agentForm = p
    .locator("main form")
    .filter({ has: p.locator("input[name=operation][value=create]") });
  await agentForm.locator("[name=name]").fill("No JavaScript agent");
  await agentForm.locator("[name=password]").fill("synthetic-only-password");
  await agentForm.locator("[name=confirm]").check();
  await agentForm.locator("button[type=submit]").click();
  await expect(agentForm.locator("input[readonly]")).toHaveValue(
    "bsa_" + "a".repeat(43),
  );
  await nojs.clearCookies({ name: "fixture-agent" });
  console.log(
    "PASS discounts no-JavaScript rejected-save text retention and AI one-time key creation; synthetic admin transport only",
  );
  await nojs.addCookies([
    { name: "fixture-blog-save", value: "conflict", url: origin },
  ]);
  await p.goto(origin + "/tr/blog/post_fixture");
  await p
    .locator("main [name=body_en]")
    .fill("No JavaScript Blog edit retained");
  await p.locator("main button[value=save]").click();
  await expect(p.locator("[data-blog-notice=conflict]")).toBeVisible();
  await expect(p.locator("main [name=body_en]")).toHaveValue(
    "No JavaScript Blog edit retained",
  );
  await nojs.clearCookies({ name: "fixture-blog-save" });
  console.log(
    "PASS Blog no-JavaScript conflict retains edits with native origin checks intact; synthetic admin only",
  );
  await nojs.addCookies([
    { name: "fixture-resource-save", value: "conflict", url: origin },
  ]);
  await p.goto(origin + "/tr/media");
  const nojsMedia = p.locator("[data-library-form=update]").first();
  await nojsMedia
    .locator("[name=alt_en]")
    .fill("No JavaScript media edit retained");
  await nojsMedia.locator("button[type=submit]").click();
  await expect(
    nojsMedia.locator("[data-library-notice=conflict]"),
  ).toBeVisible();
  await expect(nojsMedia.locator("[name=alt_en]")).toHaveValue(
    "No JavaScript media edit retained",
  );
  await nojs.clearCookies({ name: "fixture-resource-save" });
  console.log(
    "PASS media no-JavaScript conflict preservation; native origin checks intact with synthetic transport",
  );
  await nojs.close();
  assert.deepEqual(errors, []);
  console.log(
    "PASS full Turkish dashboard production fixture: real layout/proxy/routes/components/actions, saved locale/filter switching, glyphs, source/currency preservation, populated/error/auth states, 320/390/1440px, axe, EN/AR and no-JavaScript search. Synthetic admin only; not deployment acceptance.",
  );
} finally {
  if (browser) await browser.close();
  if (authBackend) await new Promise((ok) => authBackend.close(ok));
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
    resolve(root, ".local/turkish-dashboard-browser.log"),
    logs.join(""),
  );
  await rm(temp, { recursive: true, force: true });
}
