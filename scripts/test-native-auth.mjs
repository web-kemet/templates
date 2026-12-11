import assert from "node:assert/strict";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import https from "node:https";
import { expect } from "@playwright/test";
import { launchBrowser } from "./browser.mjs";
mkdirSync(".local", { recursive: true });
if (!existsSync(".local/auth-proxy-key.pem"))
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-keyout",
      ".local/auth-proxy-key.pem",
      "-out",
      ".local/auth-proxy-cert.pem",
      "-days",
      "2",
      "-subj",
      "/CN=preview.test",
    ],
    { stdio: "ignore" },
  );
let currentLocale = "en",
  stripCookie = false,
  partitioned = false;
const server = https.createServer(
  {
    key: readFileSync(".local/auth-proxy-key.pem"),
    cert: readFileSync(".local/auth-proxy-cert.pem"),
  },
  async (req, res) => {
    try {
      const host = req.headers.host;
      if (host.startsWith("workspace.arena.test")) {
        res.writeHead(200, { "content-type": "text/html" });
        res.end(
          `<iframe title="Merchant" src="https://3001-auth.e2b.app:${server.address().port}/${currentLocale}/login" width="1200" height="1000"></iframe>`,
        );
        return;
      }
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const headers = {
        ...req.headers,
        host,
        "x-forwarded-host": host,
        "x-forwarded-proto": process.env.TEST_PROXY_PROTO || "http",
      };
      delete headers["content-length"];
      const response = await fetch(`http://127.0.0.1:3001${req.url}`, {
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
      const cookies = response.headers.getSetCookie();
      if (cookies.some((c) => /Partitioned/.test(c))) partitioned = true;
      if (cookies.length && !stripCookie) out["set-cookie"] = cookies;
      res.writeHead(response.status, out);
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      res.writeHead(502);
      res.end("Test proxy failure");
    }
  },
);
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const browser = await launchBrowser([
  "--host-resolver-rules=MAP 3001-auth.e2b.app 127.0.0.1, MAP workspace.arena.test 127.0.0.1",
  "--no-proxy-server",
]);
const credentials = JSON.parse(readFileSync(".local/accounts.json")).admin;
try {
  for (const locale of ["en", "ar"]) {
    currentLocale = locale;
    stripCookie = false;
    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    const page = await context.newPage();
    await page.goto(`https://workspace.arena.test:${server.address().port}`);
    const frame = page.frameLocator("iframe");
    await expect(frame.locator("[data-cookie-probe]")).toHaveAttribute(
      "data-cookie-probe",
      "working",
    );
    await frame.locator("[name=email]").fill(credentials.email);
    await frame.locator("[name=password]").fill(credentials.password);
    await frame.locator(".m-login form button").click();
    await expect(frame.locator("#recent-products li")).toHaveCount(5);
    await frame
      .getByRole("link", {
        name: locale === "ar" ? "إدارة المنتجات" : "Manage products",
        exact: true,
      })
      .click();
    await expect(frame.locator("tbody tr")).toHaveCount(12);
    await frame.locator("tbody tr").first().getByRole("link").first().click();
    await expect(frame.locator("#media")).toBeVisible();
    const iframe = page.frames().find((f) => f.url().includes("3001-auth"));
    await iframe.goto(
      `https://3001-auth.e2b.app:${server.address().port}/${locale}/discounts`,
    );
    await expect(frame.locator("#offer-create")).toBeVisible();
    assert.ok(partitioned);
    await frame
      .getByRole("button", {
        name: locale === "ar" ? "خروج" : "Sign out",
        exact: true,
      })
      .click();
    await expect(frame.locator(".m-login form")).toBeVisible();
    assert.equal(
      (await context.cookies()).filter((c) => c.name === "bubbles-merchant")
        .length,
      0,
    );
    await context.close();
    console.log(
      `PASS native auth ${locale}: actual TLS cross-site iframe, native POST/303/session cookie round trip, overview/list/detail/offers.`,
    );
  }
  // Deliberately strip Set-Cookie like a broken intermediary. Must not show a fake authenticated dashboard.
  currentLocale = "en";
  stripCookie = true;
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  const page = await context.newPage();
  await page.goto(`https://workspace.arena.test:${server.address().port}`);
  const frame = page.frameLocator("iframe");
  await expect(frame.locator("[data-cookie-probe]")).toHaveAttribute(
    "data-cookie-probe",
    "response-cookie",
  );
  await frame.locator("[name=email]").fill(credentials.email);
  await frame.locator("[name=password]").fill(credentials.password);
  await frame.locator(".m-login form button").click();
  await expect(frame.locator(".m-login [role=alert]")).toContainText(
    "did not return the session cookie",
  );
  assert.equal(await frame.locator(".m-main").count(), 0);
  await context.close();
  console.log(
    "PASS missing cookie: authentication succeeds but dashboard denied with clear persistence error.",
  );
  const denied = await fetch("http://127.0.0.1:3001/api/merchant/login", {
    method: "POST",
    headers: {
      origin: "https://attacker.invalid",
      "content-type": "application/x-www-form-urlencoded",
    },
    body: "locale=en",
    redirect: "manual",
  });
  assert.equal(denied.status, 403);
  console.log("PASS login CSRF: foreign Origin rejected.");
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
