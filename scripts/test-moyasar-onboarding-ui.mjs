// Bounded actual component check: browser code hiding/expiry and three locales.
// Synthetic action only; not Next authentication, provider or connected acceptance.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { launchBrowser } from "./browser.mjs";
const require = createRequire(import.meta.url);
const { readdirSync } = require("node:fs");
const esbuildPackage = readdirSync(
  new URL("../node_modules/.pnpm/", import.meta.url),
).find((name) => name.startsWith("esbuild@"));
if (!esbuildPackage) throw Error("Install the workspace dependencies first");
const { build } = require(
  `../node_modules/.pnpm/${esbuildPackage}/node_modules/esbuild`,
);
const root = resolve(import.meta.dirname, ".."),
  dir = await mkdtemp(resolve(root, ".local/moyasar-ui-"));
let server, browser;
try {
  const entry = resolve(dir, "entry.tsx");
  await writeFile(
    entry,
    `import React from 'react';import{createRoot}from'react-dom/client';import{MoyasarWebhookOnboarding}from'../../apps/dashboard/components/moyasar-webhook-onboarding';const q=new URLSearchParams(location.search);createRoot(document.getElementById('root')!).render(<MoyasarWebhookOnboarding locale={q.get('locale') as any||'en'} status={{enabled:q.get('state')!=='disabled',state:q.get('state')||'code_received',url:'https://api.example.test/integrations/moyasar/webhook',event_id:'11111111-1111-4111-8111-111111111111'}}/>);`,
  );
  const output = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    platform: "browser",
    jsx: "automatic",
    nodePaths: [resolve(root, "apps/dashboard/node_modules")],
    plugins: [
      {
        name: "synthetic-reveal",
        setup(b) {
          b.onResolve({ filter: /moyasar-onboarding-action$/ }, () => ({
            path: "fixture-action",
            namespace: "fixture",
          }));
          b.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({
            contents: `export async function revealMoyasarCode(previous,form){return {attempt:previous.attempt+1,code:'654321',webhook_id:'22222222-2222-4222-8222-222222222222',expires_at:new Date(Date.now()+900).toISOString()};}`,
          }));
        },
      },
    ],
  });
  server = createServer((req, res) => {
    if (req.url.startsWith("/bundle.js")) {
      res.setHeader("Content-Type", "application/javascript");
      res.end(output.outputFiles[0].text);
    } else
      res.end(
        '<html><div id="root"></div><script src="/bundle.js"></script></html>',
      );
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  browser = await launchBrowser();
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const locale of ["en", "ar", "tr"]) {
    await page.goto(
      `http://127.0.0.1:${server.address().port}/?locale=${locale}`,
    );
    await page.locator("input[name=password]").fill("synthetic-test-only");
    await page.locator("button").click();
    await page.getByText("654321", { exact: true }).waitFor();
    assert.equal(await page.locator("input[name=password]").inputValue(), "");
    assert.equal(page.url().includes("654321"), false);
    await page
      .getByText("654321", { exact: true })
      .waitFor({ state: "detached", timeout: 5000 });
  }
  for (const state of ["disabled", "waiting", "expired"]) {
    await page.goto(
      `http://127.0.0.1:${server.address().port}/?state=${state}`,
    );
    await page.locator("h2").waitFor();
    assert.equal(await page.locator("input[name=password]").count(), 0);
    assert.equal(
      await page
        .locator("body")
        .textContent()
        .then((t) => t.includes("654321")),
      false,
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS: actual Moyasar component in Chromium, English/Arabic/Turkish reveal, cleared password, timed code removal, disabled/waiting/expired controls; synthetic action only",
  );
} finally {
  await browser?.close();
  await new Promise((r) => (server ? server.close(r) : r()));
  await rm(dir, { recursive: true, force: true });
}
