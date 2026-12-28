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

const { MerchantGatewayDraft } = load(
  "apps/dashboard/components/merchant-gateway-draft.tsx",
  {
    "../lib/gateway-draft-actions": {
      saveGatewayDraftAction: async () => {
        throw Error("SSR must not submit");
      },
    },
  },
);
test("secure gateway form renders separate environments without prefilled secrets or enable controls", () => {
  for (const gateway of ["stripe", "iyzico", "moyasar"]) {
    for (const locale of ["en", "ar"]) {
      const html = renderToStaticMarkup(
        React.createElement(MerchantGatewayDraft, {
          gateway,
          environment: "live",
          revision: 2,
          connectionState: "configured",
          locale,
        }),
      );
      assert.match(html, /type="password"/);
      assert.match(html, /name="confirm_live"/);
      assert.match(html, /name="confirm_disable"/);
      assert.match(html, /name="mfa_code"/);
      assert.match(html, /name="revision"[^>]*value="2"/);
      assert.doesNotMatch(html, /sk_live|pk_live|whsec_|value="enable"/);
      if (locale === "en") {
        assert.match(html, /Saving only creates a credential draft/);
        assert.match(html, /staff account password/);
      }
    }
  }
});

test("server action saves credentials only through authenticated API and never echoes them", async () => {
  let authenticated = 0,
    call;
  const { saveGatewayDraftAction } = load(
    "apps/dashboard/lib/gateway-draft-actions.ts",
    {
      "./medusa-admin": {
        requireMerchant: async () => {
          authenticated++;
        },
        admin: async (path, body) => {
          call = { path, body };
          return {
            gateway: "stripe",
            environment: "test",
            revision: 1,
            state: "configured",
            draft_only: true,
            activation_allowed: false,
          };
        },
      },
      "next/cache": { revalidatePath() {} },
    },
  );
  const form = new FormData();
  for (const [key, value] of Object.entries({
    locale: "en",
    gateway: "stripe",
    environment: "test",
    revision: "0",
    operation: "save",
    password: "syntheticStaffPassword",
    mfa_code: "",
    secret_key: "sk_test_syntheticOnly",
    publishable_key: "pk_test_syntheticOnly",
    webhook_secret: "whsec_syntheticOnly",
  }))
    form.set(key, value);
  const result = await saveGatewayDraftAction(
    { revision: 0, attempt: 0, state: "disabled" },
    form,
  );
  assert.equal(authenticated, 1);
  assert.equal(call.path, "/payment-gateways/stripe");
  assert.equal(call.body.credentials.secret_key, "sk_test_syntheticOnly");
  assert.equal(result.notice, "saved");
  assert.equal(result.revision, 1);
  assert.doesNotMatch(JSON.stringify(result), /synthetic|sk_test|whsec/);
});

test("server action rejects forged gateway, unconfirmed live and disable commands before API calls", async () => {
  let calls = 0;
  const { saveGatewayDraftAction } = load(
    "apps/dashboard/lib/gateway-draft-actions.ts",
    {
      "./medusa-admin": {
        requireMerchant: async () => {},
        admin: async () => {
          calls++;
          throw Error("not expected");
        },
      },
      "next/cache": { revalidatePath() {} },
    },
  );
  for (const patch of [
    { gateway: "../secrets" },
    { environment: "live" },
    { operation: "disable" },
    { revision: "-1" },
  ]) {
    const form = new FormData();
    for (const [key, value] of Object.entries({
      locale: "en",
      gateway: "stripe",
      environment: "test",
      revision: "0",
      operation: "save",
      password: "syntheticStaffPassword",
      mfa_code: "",
      ...patch,
    }))
      form.set(key, value);
    const result = await saveGatewayDraftAction(
      { revision: 0, attempt: 0, state: "disabled" },
      form,
    );
    assert.equal(result.notice, "error");
  }
  assert.equal(calls, 0);
});

test("merchant sandbox controls are separate, localized and require explicit stepup/selection confirmation", () => {
  const { MerchantGatewayActivation } = load(
    "apps/dashboard/components/merchant-gateway-activation.tsx",
    {
      "../lib/merchant-selection-actions": {
        merchantSelectionAction: async () => ({ revision: 0, attempt: 0 }),
      },
    },
  );
  for (const locale of ["en", "ar"]) {
    const html = renderToStaticMarkup(
      React.createElement(MerchantGatewayActivation, {
        locale,
        gateway: "stripe",
        draftRevision: 1,
        revision: 2,
        selected: "stripe",
        verification: "read_confirmed",
      }),
    );
    assert.match(html, /name="confirm_checkout"/);
    assert.match(html, /name="password"/);
    assert.match(html, /name="mfa_code"/);
    assert.match(html, /value="verify"/);
    assert.match(html, /value="enable"/);
    assert.match(html, /value="disable"/);
    assert.match(html, /value="rotate"/);
    assert.doesNotMatch(html, /sk_test|whsec_/);
    if (locale === "en") {
      assert.match(html, /Live conventional checkout remains blocked/);
      assert.match(html, /not proof of payment readiness/);
    }
  }
});
test("merchant enable action rejects missing confirmation and sends exact revisioned authenticated command", async () => {
  let call;
  const { merchantSelectionAction } = load(
    "apps/dashboard/lib/merchant-selection-actions.ts",
    {
      "./medusa-admin": {
        requireMerchant: async () => {},
        admin: async (path, body) => {
          call = { path, body };
          return {
            revision: 3,
            state: "enabled",
            gateway: "stripe",
            environment: "test",
            mode: "test",
            scope: "merchant_checkout",
            selected_draft_revision: 1,
            saved_credentials_in_use: true,
            rotation_available: false,
          };
        },
      },
      "next/cache": { revalidatePath: () => {} },
    },
  );
  const form = new FormData();
  for (const [key, value] of Object.entries({
    locale: "en",
    gateway: "stripe",
    draft_revision: "1",
    revision: "2",
    operation: "enable",
    password: "synthetic",
  }))
    form.set(key, value);
  assert.equal(
    (await merchantSelectionAction({ revision: 2, attempt: 0 }, form)).notice,
    "error",
  );
  assert.equal(call, undefined);
  form.set("confirm_checkout", "yes");
  assert.equal(
    (await merchantSelectionAction({ revision: 2, attempt: 0 }, form)).notice,
    "enabled",
  );
  assert.deepEqual(call, {
    path: "/merchant-payment-selection",
    body: {
      operation: "enable",
      password: "synthetic",
      mfa_code: "",
      gateway: "stripe",
      draft_revision: 1,
      revision: 2,
      confirmation: "enable_test_checkout",
    },
  });
});

test("crypto staging activation controls are localized, explicit and obligation-aware", () => {
  const { NowpaymentsActivation } = load(
    "apps/dashboard/components/nowpayments-activation.tsx",
    {
      "../lib/nowpayments-activation-actions": {
        nowpaymentsActivationAction: async () => ({ revision: 1, attempt: 0 }),
      },
    },
  );
  for (const locale of ["en", "ar"]) {
    const html = renderToStaticMarkup(
      React.createElement(NowpaymentsActivation, {
        locale,
        revision: 1,
        connectionState: "configured",
      }),
    );
    assert.match(html, /name="password"/);
    assert.match(html, /name="mfa_code"/);
    assert.match(html, /name="confirmation"/);
    assert.match(html, /value="start_drain"/);
    assert.match(html, /value="finish_drain"/);
    if (locale === "en") {
      assert.match(html, /real API, not a sandbox/);
      assert.match(html, /does not cancel existing payments/);
    }
  }
});
test("crypto activation server action rejects unconfirmed changes and pins revision/operation", async () => {
  let call;
  const { nowpaymentsActivationAction } = load(
    "apps/dashboard/lib/nowpayments-activation-actions.ts",
    {
      "./medusa-admin": {
        requireMerchant: async () => {},
        admin: async (path, body) => {
          call = { path, body };
          return { revision: 2, state: "draining" };
        },
      },
      "next/cache": { revalidatePath: () => {} },
    },
  );
  const form = new FormData();
  for (const [key, value] of Object.entries({
    locale: "en",
    operation: "start_drain",
    revision: "1",
    password: "synthetic",
  }))
    form.set(key, value);
  assert.equal(
    (await nowpaymentsActivationAction({ revision: 1, attempt: 0 }, form))
      .notice,
    "review",
  );
  assert.equal(call, undefined);
  form.set("confirmation", "yes");
  assert.equal(
    (await nowpaymentsActivationAction({ revision: 1, attempt: 0 }, form))
      .notice,
    "changed",
  );
  assert.equal(call.path, "/nowpayments-activation");
  assert.equal(call.body.confirmation, "isolated_staging_external_crypto");
  assert.equal(call.body.revision, 1);
});

test("explicit rotation actions bind the revision, reject live projections and lock uncertain outcomes until status reload", async () => {
  let calls = 0,
    last;
  let reply = {
    revision: 3,
    state: "enabled",
    gateway: "stripe",
    environment: "test",
    mode: "test",
    scope: "merchant_checkout",
    selected_draft_revision: 4,
    saved_credentials_in_use: true,
    rotation_available: false,
  };
  const { merchantSelectionAction } = load(
    "apps/dashboard/lib/merchant-selection-actions.ts",
    {
      "./medusa-admin": {
        requireMerchant: async () => {},
        admin: async (path, body) => {
          calls++;
          last = { path, body };
          return reply;
        },
      },
      "next/cache": { revalidatePath: () => {} },
    },
  );
  const form = new FormData();
  for (const [k, v] of Object.entries({
    locale: "tr",
    gateway: "stripe",
    draft_revision: "4",
    revision: "2",
    operation: "rotate",
    password: "synthetic-password",
    mfa_code: "",
    confirm_checkout: "yes",
  }))
    form.set(k, v);
  const initial = {
    revision: 2,
    attempt: 0,
    selectedGateway: "stripe",
    checkoutState: "enabled",
    activeDraftRevision: 1,
    currentSaved: false,
    rotationAvailable: true,
    verificationFresh: true,
  };
  const result = await merchantSelectionAction(initial, form);
  assert.equal(result.notice, "rotated");
  assert.equal(result.activeDraftRevision, 4);
  assert.equal(result.currentSaved, true);
  assert.equal(last.body.confirmation, "rotate_test_checkout_credentials");
  assert.equal(last.body.revision, 2);
  assert.equal(last.body.draft_revision, 4);
  assert.ok(!("environment" in last.body));
  assert.ok(!JSON.stringify(result).includes("synthetic-password"));
  reply = { ...reply, environment: "live", mode: "live" };
  const failed = await merchantSelectionAction(initial, form);
  assert.equal(failed.notice, "error");
  assert.equal(failed.revision, 2);
  const before = calls;
  await merchantSelectionAction(failed, form);
  assert.equal(
    calls,
    before,
    "Unknown write cannot be repeated without reloading status",
  );
  form.set("revision", "3");
  const stale = await merchantSelectionAction(initial, form);
  assert.equal(stale.notice, "error");
  assert.equal(
    calls,
    before,
    "Tampered/stale form revision must not reach the backend",
  );
});
