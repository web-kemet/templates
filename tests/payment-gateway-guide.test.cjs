const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve, dirname } = require("node:path");
const Module = require("node:module");
const { createRequire } = Module;
const dashboardRequire = createRequire(resolve("apps/dashboard/package.json"));
const backendRequire = createRequire(resolve("apps/backend/package.json"));
const ts = backendRequire("typescript");
const React = dashboardRequire("react");
const { renderToStaticMarkup } = dashboardRequire("react-dom/server");
// Transpile the actual TS/TSX source in memory; no source mocks or output files.
function load(relative, dependencies = {}) {
  const filename = resolve(relative);
  const source = readFileSync(filename, "utf8");
  const code = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2021,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;
  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(dirname(filename));
  const originalRequire = mod.require.bind(mod);
  mod.require = (id) =>
    Object.hasOwn(dependencies, id) ? dependencies[id] : originalRequire(id);
  mod._compile(code, filename);
  return mod.exports;
}
const catalog = load("apps/dashboard/lib/payment-gateways.ts");
const { PaymentGatewayGuide } = load(
  "apps/dashboard/components/payment-gateway-guide.tsx",
  { "../lib/payment-gateways": catalog },
);
const render = (locale, selected) =>
  renderToStaticMarkup(
    React.createElement(PaymentGatewayGuide, { locale, selected }),
  );

test("only approved gateways are selectable; untrusted identifiers never become destinations", () => {
  assert.deepEqual(
    catalog.gatewayGuides.map((item) => item.id),
    ["stripe", "iyzico", "moyasar", "nowpayments"],
  );
  for (const bad of [
    "__proto__",
    "constructor",
    "https://attacker.invalid",
    "stripe<script>",
    null,
    ["stripe"],
  ])
    assert.equal(catalog.gatewayGuide(bad), undefined);
  for (const guide of catalog.gatewayGuides) {
    for (const destination of [guide.dashboard, guide.documentation]) {
      const url = new URL(destination);
      assert.equal(url.protocol, "https:");
      assert.equal(url.username, "");
      assert.equal(url.password, "");
    }
  }
});

test("selection renders merchant actions for each gateway with fixed safe outbound links", () => {
  for (const guide of catalog.gatewayGuides) {
    const html = render("en", guide.id);
    assert.match(html, /aria-current="page"/);
    assert.ok(html.includes(`href="${guide.dashboard}"`));
    assert.ok(html.includes(`href="${guide.documentation}"`));
    assert.match(html, /rel="noopener noreferrer"/);
    assert.match(html, /referrerPolicy="no-referrer"/i);
    assert.match(html, /Back to gateway selection/);
    assert.match(html, /Your responsibility: account approval/);
    assert.match(
      html,
      /Our responsibility: the supported checkout integration/,
    );
    assert.match(html, /Next: finish any identity or business approval/);
    assert.match(html, /Do not guess a URL/);
    assert.match(html, /<button[^>]*disabled=""/);
    assert.match(html, /setup guidance only/);
    assert.doesNotMatch(
      html,
      /<input|<form|type="password"|payment gateway.*completed/i,
    );
  }
});

test("Arabic merchant guide is translated and carries the same unavailable activation boundary", () => {
  for (const guide of catalog.gatewayGuides) {
    const html = render("ar", guide.id);
    assert.match(html, /مسؤوليتك/);
    assert.match(html, /مسؤوليتنا/);
    assert.match(html, /العودة إلى اختيار البوابة/);
    assert.match(html, /التفعيل الفعلي غير متاح/);
    assert.match(html, /<button[^>]*disabled=""/);
    assert.match(html, /href="\/ar\/payments\?gateway=/);
  }
});

test("unselected and invalid selections offer recovery without implying a saved connection", () => {
  assert.match(render("en"), /Next step: choose a gateway/);
  const html = render("en", "javascript:alert(1)");
  assert.match(html, /Unknown gateway/);
  assert.doesNotMatch(html, /javascript:/);
  assert.doesNotMatch(html, /aria-current="page"/);
  assert.match(html, /does not connect an account or enable checkout/);
});
