// No admin writes: ephemeral browser carts only. Real TLS cross-site iframe transport.
import assert from "node:assert/strict";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import https from "node:https";
import { expect } from "@playwright/test";
import { launchBrowser } from "./browser.mjs";
mkdirSync(".local", { recursive: true });
if (!existsSync(".local/cart-proxy-key.pem"))
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-keyout",
      ".local/cart-proxy-key.pem",
      "-out",
      ".local/cart-proxy-cert.pem",
      "-days",
      "2",
      "-subj",
      "/CN=preview.test",
    ],
    { stdio: "ignore" },
  );
let previewHost = "3000-cart.e2b.app";
let locale = "en",
  legacy = false,
  sawPartitioned = false;
const server = https.createServer(
  {
    key: readFileSync(".local/cart-proxy-key.pem"),
    cert: readFileSync(".local/cart-proxy-cert.pem"),
  },
  async (req, res) => {
    try {
      const host = req.headers.host;
      if (host.startsWith("workspace.arena.test")) {
        res.writeHead(200, { "content-type": "text/html" });
        res.end(
          `<style>body{margin:0}iframe{border:0;width:100%;height:100vh}</style><iframe title="Storefront" src="https://${previewHost}:${server.address().port}/${locale}/shop"></iframe>`,
        );
        return;
      }
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const headers = {
        ...req.headers,
        host,
        "x-forwarded-host": host,
        "x-forwarded-proto": "http",
      };
      delete headers["content-length"];
      const response = await fetch(`http://127.0.0.1:3000${req.url}`, {
        method: req.method,
        headers,
        body: chunks.length ? Buffer.concat(chunks) : undefined,
        redirect: "manual",
      });
      const out = Object.fromEntries(response.headers);
      for (const h of [
        "content-encoding",
        "transfer-encoding",
        "content-length",
        "set-cookie",
      ])
        delete out[h];
      let cookies = response.headers.getSetCookie();
      if (
        cookies.some(
          (c) =>
            c.startsWith("bubbles-cart-preview=") && /Partitioned/i.test(c),
        )
      )
        sawPartitioned = true;
      if (legacy)
        cookies = cookies.map((c) =>
          c
            .replace(/;\s*Partitioned/gi, "")
            .replace(/SameSite=None/gi, "SameSite=Lax"),
        );
      if (cookies.length) out["set-cookie"] = cookies;
      res.writeHead(response.status, out);
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      res.writeHead(502);
      res.end("Cart test proxy failure");
    }
  },
);
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const browser = await launchBrowser([
  "--host-resolver-rules=MAP store-preview.test 127.0.0.1, MAP 3000-cart.e2b.app 127.0.0.1, MAP workspace.arena.test 127.0.0.1",
  "--no-proxy-server",
]);
const origin = `https://workspace.arena.test:${server.address().port}`;
async function open(context) {
  const page = await context.newPage();
  await page.goto(origin);
  await expect(
    page.frameLocator("iframe").locator(".f-product"),
  ).not.toHaveCount(0);
  return {
    page,
    frame: page.frames().find((f) => f.url().includes(previewHost)),
  };
}
async function add(frame, navigate = true, index = 0) {
  const form = frame
    .locator(".f-product form")
    .filter({ has: frame.locator("button:not([disabled])") })
    .nth(index);
  await form.locator("button").click();
  await expect(form.locator("[role=status]")).toContainText(
    locale === "ar" ? "أُضيف" : "Item added",
  );
  assert.ok(
    new URL(frame.url()).pathname.endsWith("/shop"),
    "add must stay on shop",
  );
  if (navigate) await form.locator(".f-add-feedback a").click();
}
try {
  // Reproduce the original session loss by downgrading ONLY the response cookie policy.
  legacy = true;
  let context = await browser.newContext({
    ignoreHTTPSErrors: true,
    viewport: { width: 390, height: 844 },
  });
  let { page, frame } = await open(context);
  await frame.locator(".f-product form button:not([disabled])").first().click();
  await expect(frame.locator(".f-add-feedback[role=alert]")).toContainText(
    "did not keep the cart session",
  );
  await expect(frame.locator(".f-add-feedback[role=alert]")).not.toContainText(
    "Item added",
  );
  await frame.goto(`https://${previewHost}:${server.address().port}/en/cart`);
  await expect(frame.locator(".f-empty")).toBeVisible();
  await context.close();
  console.log(
    "PASS reproduction: legacy Lax cookie loses cart in cross-site iframe.",
  );
  legacy = false;
  for (locale of ["en", "ar"]) {
    // Public hostname differs from e2b and proto is rewritten to HTTP by the TLS proxy.
    previewHost = locale === "ar" ? "store-preview.test" : "3000-cart.e2b.app";
    context = await browser.newContext({
      ignoreHTTPSErrors: true,
      viewport: { width: 390, height: 844 },
    });
    ({ page, frame } = await open(context));
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // An obsolete nonpartitioned cookie must not shadow the new preview session.
    await context.addCookies([
      {
        name: "bubbles-cart",
        value: "cart_obsolete",
        domain: previewHost,
        path: "/",
        secure: true,
        sameSite: "None",
      },
    ]);
    await add(frame, false, 0);
    await add(frame, true, 1);
    const rows = frame.locator(".f-cart-table tbody tr");
    await expect(rows).toHaveCount(2);
    const row = rows.first();
    await expect(row.locator(".f-quantity > span")).toHaveText("1");
    await row.locator(".f-quantity form").last().locator("button").click();
    await expect(row.locator(".f-quantity > span")).toHaveText("2");
    await frame.goto(frame.url());
    await expect(row.locator(".f-quantity > span")).toHaveText("2");
    // Invalid submitted quantities must leave the existing cart/items intact.
    await row
      .locator(".f-quantity form")
      .last()
      .locator("[name=quantity]")
      .evaluate((el) => (el.value = "101"));
    await row.locator(".f-quantity form").last().locator("button").click();
    await expect(frame.locator("[role=alert]")).toBeVisible();
    await expect(row.locator(".f-quantity > span")).toHaveText("2");
    await row.locator(".f-quantity form").first().locator("button").click();
    await expect(row.locator(".f-quantity > span")).toHaveText("1");
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const dims = await frame.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
        table: document.querySelector(".f-table-scroll").scrollWidth,
        tableClient: document.querySelector(".f-table-scroll").clientWidth,
      }));
      assert.ok(
        dims.scroll <= dims.client + 1,
        `${locale}/${width}: document overflow ${JSON.stringify(dims)}`,
      );
      assert.ok(
        dims.table <= dims.tableClient + 1,
        `${locale}/${width}: cart overflow ${JSON.stringify(dims)}`,
      );
      await expect(row.locator(".f-quantity button").last()).toBeInViewport();
    }
    await page.setViewportSize({ width: 390, height: 900 });
    await page.screenshot({
      path: `.local/cart-mobile-fixed-${locale}.png`,
      fullPage: true,
    });
    assert.equal(await frame.locator(".f-cart-count").textContent(), "2");
    await row.locator(".f-cart-remove button").click();
    await expect(rows).toHaveCount(1);
    await rows.first().locator(".f-cart-remove button").click();
    await expect(frame.locator(".f-empty")).toBeVisible();
    assert.deepEqual(errors, []);
    await context.close();
    console.log(
      `PASS ${locale}: embedded add stays in shop; quantity +/- and reload persist; invalid input preserves item; 320/390/768/1280 no overflow; remove works.`,
    );
  }
  assert.ok(
    sawPartitioned,
    "preview cookie must be Secure SameSite=None Partitioned",
  );
  // First-party product-details path also stays put after adding.
  context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  page = await context.newPage();
  await page.goto("http://127.0.0.1:3000/en/shop");
  await page.locator(".f-product h3 a").first().click();
  const productURL = page.url();
  await page.locator(".f-product-options button[type=submit]").click();
  await expect(page.locator(".f-product-options [role=status]")).toContainText(
    "Item added",
  );
  assert.equal(page.url(), productURL);
  await page.locator(".f-product-options .f-add-feedback a").click();
  await expect(page.locator(".f-cart-table tbody tr")).toHaveCount(1);
  await page.locator(".f-cart-remove button").click();
  await expect(page.locator(".f-empty")).toBeVisible();
  await context.close();
  console.log(
    "PASS first-party product details: add stays on product; view cart and remove work.",
  );
  context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  page = await context.newPage();
  await page.goto(productURL);
  await page.locator(".f-product-options button[type=submit]").click();
  await expect(page.locator(".f-product-options [role=status]")).toContainText(
    "Open your cart to check your items",
  );
  assert.equal(page.url(), productURL);
  await page.locator(".f-product-options .f-add-feedback a").click();
  await expect(page.locator(".f-cart-table tbody tr")).toHaveCount(1);
  await page.locator(".f-cart-remove button").click();
  await expect(page.locator(".f-empty")).toBeVisible();
  await context.close();
  console.log(
    "PASS JavaScript-disabled product add, inline confirmation, cart persistence and remove.",
  );
} finally {
  await browser.close();
  await new Promise((ok) => server.close(ok));
}
