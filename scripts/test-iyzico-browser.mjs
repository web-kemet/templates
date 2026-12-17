// Isolated Next fixture imports the real shopper components/actions/callback.
// Backend responses and the external provider page are synthetic; no merchant data.
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, symlink, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer } from "node:http";
import { createServer as tcpServer } from "node:net";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { expect } from "@playwright/test";
import { launchBrowser } from "./browser.mjs";
const root = resolve(import.meta.dirname, ".."),
  hash = (value) =>
    createHash("sha256").update(JSON.stringify(value)).digest("hex");
const cart = {
  id: "cart_browserSynthetic",
  region_id: "reg_synthetic",
  currency_code: "try",
  email: "synthetic@example.test",
  items: [
    {
      id: "cali_synthetic",
      variant_id: "variant_synthetic",
      product_id: "prod_synthetic",
      title: "Synthetic item",
      quantity: 2,
      unit_price: 11,
      total: 22,
    },
  ],
  total: 22,
  subtotal: 22,
  tax_total: 0,
  shipping_total: 0,
  discount_total: 0,
  shipping_address: {
    first_name: "Synthetic",
    last_name: "Buyer",
    address_1: "Test only",
    address_2: "",
    city: "Istanbul",
    postal_code: "34000",
    country_code: "tr",
    phone: "",
  },
  shipping_methods: [{ shipping_option_id: "so_synthetic", amount: 0 }],
};
const revision = hash({
  email: cart.email,
  address: [
    "first_name",
    "last_name",
    "address_1",
    "address_2",
    "city",
    "postal_code",
    "country_code",
    "phone",
  ].map((k) => cart.shipping_address[k] || ""),
  items: cart.items
    .map((i) => [i.id, i.variant_id, i.quantity, i.unit_price])
    .sort(),
  codes: [],
});
cart.metadata = { checkout_delivery_revision: revision };
const price = hash({
  currency: cart.currency_code,
  totals: [22, 22, 0, 0, 0].map(String),
  items: cart.items.map((i) => [
    i.id,
    i.quantity,
    String(i.unit_price),
    String(i.total),
  ]),
  shipping: [["so_synthetic", "0"]],
});
const bridge = "synthetic-browser-bridge-secret-000000",
  owner = "a".repeat(64);
let settled = false,
  handoffs = 0,
  verifies = 0,
  browser,
  child;
const logs = [];
const backend = createServer(async (req, res) => {
  let value;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = chunks.length
    ? JSON.parse(Buffer.concat(chunks).toString())
    : undefined;
  const path = new URL(req.url, "http://synthetic.test").pathname;
  if (path === "/store/iyzico-checkout/config")
    value = { enabled: true, mode: "test", provider_id: "pp_iyzico_iyzico" };
  else if (
    path.startsWith("/store/carts/") &&
    path.endsWith("delivery-coverage")
  )
    value = { coverage: { supported: true, profile_id: "sp_synthetic" } };
  else if (path.startsWith("/store/carts/")) value = { cart };
  else if (path === "/store/regions/reg_synthetic")
    value = {
      region: { countries: [{ iso_2: "tr", display_name: "Turkey" }] },
    };
  else if (path === "/store/shipping-options")
    value = {
      shipping_options: [
        {
          id: "so_synthetic",
          name: "Synthetic delivery",
          amount: 0,
          price_type: "flat",
          shipping_profile_id: "sp_synthetic",
        },
      ],
    };
  else if (path === "/store/iyzico-checkout/handoff") {
    assert.equal(req.headers["x-checkout-bridge"], bridge);
    assert.equal(req.headers["x-checkout-owner"], owner);
    assert.equal(body.cart_id, cart.id);
    assert.equal(body.trusted_ip, "192.0.2.1");
    handoffs++;
    value = {
      status: "ready",
      checkout_url:
        "https://sandbox-cpp.iyzipay.com/?token=synthetic_browser_token",
    };
  } else if (path === "/store/iyzico-checkout/complete") {
    verifies++;
    value = settled
      ? {
          status: "order",
          order: { display_id: 123, total: 22, currency_code: "try" },
        }
      : { status: "pending" };
  } else {
    res.statusCode = 404;
    value = { status: "unavailable" };
  }
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(value));
});
const temp = await mkdtemp(resolve(root, ".local/iyzico-browser-"));
try {
  await new Promise((ok) => backend.listen(0, "127.0.0.1", ok));
  const probe = tcpServer();
  await new Promise((ok) => probe.listen(0, "127.0.0.1", ok));
  const port = probe.address().port;
  await new Promise((ok) => probe.close(ok));
  const base = `http://127.0.0.1:${port}`;
  await symlink(
    resolve(root, "apps/storefront/node_modules"),
    resolve(temp, "node_modules"),
    "dir",
  );
  await mkdir(resolve(temp, "app/[locale]/iyzico-return"), { recursive: true });
  await mkdir(resolve(temp, "app/api/iyzico-return"), { recursive: true });
  await writeFile(
    resolve(temp, "package.json"),
    JSON.stringify({
      name: "isolated-iyzico-browser",
      private: true,
      dependencies: { next: "16.2.11", react: "19.2.4", "react-dom": "19.2.4" },
    }),
  );
  await writeFile(
    resolve(temp, "next.config.mjs"),
    `export default {allowedDevOrigins:["127.0.0.1","localhost"],experimental:{externalDir:true},transpilePackages:["@bubbles/locale","@bubbles/ui"],outputFileTracingRoot:${JSON.stringify(root)}};`,
  );
  await writeFile(
    resolve(temp, "app/layout.tsx"),
    `export default function Layout({children}:{children:React.ReactNode}){return <html><body><style>{'body{font-family:system-ui;max-width:640px;margin:auto;padding:16px}label{display:block;margin:12px 0}input{max-width:100%;box-sizing:border-box}fieldset{min-width:0}button{padding:12px}'}</style>{children}</body></html>}`,
  );
  await writeFile(
    resolve(temp, "app/hydrated.tsx"),
    `"use client";import {useEffect} from "react";export function Hydrated(){useEffect(()=>{document.documentElement.dataset.hydrated="true";},[]);return null;}`,
  );
  await writeFile(
    resolve(temp, "app/[locale]/page.tsx"),
    `import {Hydrated} from "../hydrated";import {NativeIyzicoCheckout} from ${JSON.stringify(resolve(root, "apps/storefront/components/native-iyzico-checkout"))};import {CheckoutFormsProvider,CheckoutAddressForm} from ${JSON.stringify(resolve(root, "apps/storefront/components/checkout-forms"))};export default async function Page({params}:{params:Promise<{locale:string}>}){const {locale:l}=await params;const locale=l==="ar"?"ar":"en";return <main dir={locale==="ar"?"rtl":"ltr"}><h1>Isolated checkout test</h1><Hydrated/><CheckoutFormsProvider><CheckoutAddressForm locale={locale} countries={[{iso_2:"tr",display_name:"Turkey"}]} initial={${JSON.stringify({ ...cart.shipping_address, email: cart.email })}}/><NativeIyzicoCheckout locale={locale} revision=${JSON.stringify(revision)} priceRevision=${JSON.stringify(price)} confirmed={true}/></CheckoutFormsProvider></main>}`,
  );
  await writeFile(
    resolve(temp, "app/[locale]/iyzico-return/page.tsx"),
    `import Page from ${JSON.stringify(resolve(root, "apps/storefront/app/[locale]/iyzico-return/page"))};import {Hydrated} from "../../hydrated";export {dynamic,metadata} from ${JSON.stringify(resolve(root, "apps/storefront/app/[locale]/iyzico-return/page"))};export default function Return(props:{params:Promise<{locale:string}>}){return <><Hydrated/><Page {...props}/></>;}`,
  );
  await writeFile(
    resolve(temp, "app/api/iyzico-return/route.ts"),
    `export {POST,dynamic} from ${JSON.stringify(resolve(root, "apps/storefront/app/api/iyzico-return/route"))};`,
  );
  child = spawn(
    resolve(root, "apps/storefront/node_modules/.bin/next"),
    ["dev", "--webpack", "--hostname", "0.0.0.0", "--port", String(port)],
    {
      cwd: temp,
      env: {
        ...process.env,
        NODE_ENV: "development",
        NEXT_TELEMETRY_DISABLED: "1",
        MEDUSA_BACKEND_URL: `http://127.0.0.1:${backend.address().port}`,
        MEDUSA_PUBLISHABLE_KEY: "pk_synthetic_browser",
        IYZICO_NATIVE_TEST_CHECKOUT_ENABLED: "true",
        IYZICO_CHECKOUT_BRIDGE_SECRET: bridge,
        IYZICO_TRUSTED_IP_HEADER: "x-real-ip",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  await new Promise((ok, fail) => {
    const timer = setTimeout(
      () => fail(Error("Isolated Next startup timed out")),
      60000,
    );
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
      fail(Error(`Isolated Next exited ${code}`));
    });
  });
  browser = await launchBrowser();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    extraHTTPHeaders: { "x-real-ip": "192.0.2.1" },
  });
  await context.addCookies([
    {
      name: "bubbles-cart",
      value: cart.id,
      url: base,
      httpOnly: true,
      sameSite: "Lax",
    },
    {
      name: "bubbles-checkout-owner",
      value: owner,
      url: base,
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
  await context.route("https://sandbox-cpp.iyzipay.com/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<h1>Synthetic iyzico sandbox</h1><form method="POST" action="${base}/api/iyzico-return"><input name="token" value="synthetic_browser_token" type="hidden"/><button>Return from sandbox</button></form>`,
    }),
  );
  const page = await context.newPage();
  await page.goto(base + "/en");
  await page.waitForFunction(
    () => document.documentElement.dataset.hydrated === "true",
  );
  const pay = page.getByRole("button", { name: "Continue to iyzico sandbox" });
  await expect(pay).toBeEnabled();
  await page.locator('[name="first_name"]').fill("Changed");
  await expect(pay).toBeDisabled();
  await page.locator('[name="first_name"]').fill("Synthetic");
  await expect(pay).toBeEnabled();
  await pay.click();
  assert.equal(handoffs, 0); // Native HTML validation blocks missing identity/consent.
  await page.locator('[name="identity_number"]').fill("11111111111");
  await page.locator('[name="billing_same_as_shipping"]').check();
  await pay.click();
  await expect(
    page.getByRole("heading", { name: "Synthetic iyzico sandbox" }),
  ).toBeVisible();
  assert.equal(handoffs, 1);
  await page.getByRole("button", { name: "Return from sandbox" }).click();
  await expect(page).toHaveURL(base + "/en/iyzico-return");
  assert.ok(!page.url().includes("token"));
  await page.waitForFunction(
    () => document.documentElement.dataset.hydrated === "true",
  );
  await page.getByRole("button", { name: "Verify order completion" }).click();
  await expect(
    page.getByText(/Order completion is not confirmed yet/),
  ).toBeVisible();
  settled = true;
  await page.getByRole("button", { name: "Verify order completion" }).click();
  await expect(
    page.getByRole("heading", { name: "Your order has been placed" }),
  ).toBeVisible();
  assert.ok(verifies >= 2);
  await page.goto(base + "/ar");
  await expect(
    page.getByRole("heading", { name: "iyzico — اختبار فقط" }),
  ).toBeVisible();
  assert.equal(await page.locator("main").getAttribute("dir"), "rtl");
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    true,
  );
  console.log(
    JSON.stringify({
      browser: "Chromium",
      real_components_and_server_actions: true,
      isolated_backend: "synthetic",
      dirty_cart_blocks_submit: true,
      required_identity_and_consent: true,
      sandbox_redirect: true,
      callback_strips_claims: true,
      pending_then_receipt: true,
      arabic_mobile_rtl: true,
    }),
  );
} catch (error) {
  await writeFile(resolve(root, ".local/iyzico-browser.log"), logs.join(""));
  throw error;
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
  await new Promise((ok) => backend.close(ok));
  await rm(temp, { recursive: true, force: true });
}
