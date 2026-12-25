// Actual built storefront HTTP/cookies; native auth/mail response transport is synthetic.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { launchBrowser } from "./browser.mjs";
const root = resolve(import.meta.dirname, "..");
let child, browser;
const calls = [];
let mode = "ok";
const upstream = createServer(async (req, res) => {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  calls.push({
    path: req.url,
    authorization: req.headers.authorization,
    body: raw ? JSON.parse(raw) : null,
  });
  if (req.url === "/integrations/customer-auth") {
    assert.equal(
      req.headers["x-customer-auth-bridge"],
      "synthetic-runtime-bridge-".repeat(3),
    );
    res.writeHead(mode === "fail" ? 500 : 202, {
      "content-type": "application/json",
    });
    res.end('{"private":"NEVER_ECHO"}');
  } else if (req.url === "/store/customer-security") {
    assert.equal(req.headers.authorization, "Bearer synthetic-runtime-session");
    assert.equal(
      req.headers["x-publishable-api-key"],
      "synthetic-runtime-public-key",
    );
    res.writeHead(200, {
      "content-type": mode === "wrong-type" ? "text/html" : "application/json",
    });
    res.end(
      mode === "oversize"
        ? JSON.stringify({ email_verified: true, private: "x".repeat(17000) })
        : '{"email_verified":true,"private":"NEVER_ECHO"}',
    );
  } else {
    res.writeHead(404);
    res.end();
  }
});
try {
  await new Promise((ok) => upstream.listen(0, "127.0.0.1", ok));
  const probe = createServer();
  await new Promise((ok) => probe.listen(0, "127.0.0.1", ok));
  const port = probe.address().port;
  await new Promise((ok) => probe.close(ok));
  const origin = "http://127.0.0.1:" + port;
  let logs = "";
  child = spawn(
    process.execPath,
    [
      resolve(root, "apps/storefront/node_modules/next/dist/bin/next"),
      "start",
      "--hostname",
      "0.0.0.0",
      "--port",
      String(port),
    ],
    {
      cwd: resolve(root, "apps/storefront"),
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        NODE_ENV: "production",
        NODE_OPTIONS: "--max-old-space-size=1536",
        NEXT_TELEMETRY_DISABLED: "1",
        CUSTOMER_AUTH_EMAIL_ENABLED: "true",
        CUSTOMER_STOREFRONT_ORIGIN: origin,
        CUSTOMER_AUTH_BRIDGE_SECRET: "synthetic-runtime-bridge-".repeat(3),
        MEDUSA_BACKEND_URL: "http://127.0.0.1:" + upstream.address().port,
        MEDUSA_PUBLISHABLE_KEY: "synthetic-runtime-public-key",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  await new Promise((ok, fail) => {
    const timer = setTimeout(
      () => fail(Error("Storefront startup timeout: " + logs)),
      60000,
    );
    const onExit = (code) => {
      clearTimeout(timer);
      fail(Error("Storefront exited " + code + ": " + logs));
    };
    child.once("exit", onExit);
    child.once("error", fail);
    for (const stream of [child.stdout, child.stderr])
      stream.on("data", (data) => {
        logs = (logs + data.toString()).slice(-4000);
        if (logs.includes("Ready in")) {
          clearTimeout(timer);
          child.off("exit", onExit);
          ok();
        }
      });
  });
  browser = await launchBrowser();
  const context = await browser.newContext();
  const page = await context.newPage();
  const anonymous = await context.request.get(origin + "/api/customer-auth");
  assert.equal(anonymous.status(), 401);
  for (const [body, headers, status] of [
    [
      '{"operation":"reset-request","email":"a@b.test"}',
      { origin: "https://foreign.test", "content-type": "application/json" },
      403,
    ],
    [
      '{"operation":"reset-request","email":"a@b.test"}',
      { origin, "content-type": "application/json-extra" },
      415,
    ],
    ["x".repeat(6001), { origin, "content-type": "application/json" }, 413],
    [
      '{"operation":"verify-request"}',
      { origin, "content-type": "application/json" },
      401,
    ],
    [
      '{"operation":"reset-request","email":"a@b.test","token":"NEVER_ECHO"}',
      { origin, "content-type": "application/json" },
      400,
    ],
  ]) {
    const r = await context.request.post(origin + "/api/customer-auth", {
      headers,
      data: body,
    });
    assert.equal(r.status(), status);
    assert.equal(r.headers()["cache-control"], "private, no-store");
    assert.equal((await r.text()).includes("NEVER_ECHO"), false);
  }
  assert.equal(calls.length, 0);
  await context.addCookies([
    {
      name: "bubbles-customer",
      value: "synthetic-runtime-session",
      url: origin,
      httpOnly: true,
    },
  ]);
  await page.goto(origin + "/api/customer-auth");
  const browserResult = await page.evaluate(async () => {
    const r = await fetch("/api/customer-auth", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ operation: "verify-request", locale: "ar" }),
    });
    return {
      status: r.status,
      data: await r.json(),
      corp: r.headers.get("cross-origin-resource-policy"),
    };
  });
  assert.deepEqual(browserResult, {
    status: 202,
    data: { success: true },
    corp: "same-origin",
  });
  assert.equal(calls.at(-1).authorization, "Bearer synthetic-runtime-session");
  const status = await context.request.get(origin + "/api/customer-auth");
  assert.equal(status.status(), 200);
  assert.deepEqual(await status.json(), { email_verified: true });
  for (mode of ["wrong-type", "oversize"])
    assert.equal(
      (await context.request.get(origin + "/api/customer-auth")).status(),
      503,
    );
  mode = "fail";
  const reset = {
    operation: "reset-confirm",
    token: "synthetic-runtime-reset",
    password: "synthetic-runtime-password",
    locale: "en",
  };
  assert.equal(
    (
      await context.request.post(origin + "/api/customer-auth", {
        headers: { origin },
        data: reset,
      })
    ).status(),
    503,
  );
  assert.ok(
    (await context.cookies()).some((c) => c.name === "bubbles-customer"),
  );
  mode = "ok";
  const success = await context.request.post(origin + "/api/customer-auth", {
    headers: { origin },
    data: reset,
  });
  assert.equal(success.status(), 200);
  assert.deepEqual(await success.json(), { success: true });
  assert.equal(
    (await context.cookies()).some((c) => c.name === "bubbles-customer"),
    false,
  );
  assert.equal(calls.at(-1).authorization, "Bearer synthetic-runtime-reset");
  assert.equal("token" in calls.at(-1).body, false);
  console.log(
    "PASS actual production storefront customer recovery/status HTTP: origin/type/field/body/auth admission, same-origin browser POST, private bounded status, reset credential source and cookie retention/removal. Synthetic upstream only; not provider/deployed acceptance.",
  );
} finally {
  await browser?.close();
  child?.kill("SIGTERM");
  if (child && child.exitCode === null)
    await new Promise((ok) => {
      child.once("exit", ok);
      setTimeout(ok, 5000).unref();
    });
  upstream.closeAllConnections();
  await new Promise((ok) => upstream.close(ok));
}
