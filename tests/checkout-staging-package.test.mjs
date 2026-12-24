import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import {
  readFile,
  mkdtemp,
  mkdir,
  copyFile,
  writeFile,
  chmod,
  rm,
} from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import {
  overlay,
  backendKeys,
  frontendKeys,
  parsePrivateConfiguration,
  validateCheckoutStaging,
} from "../scripts/lib/checkout-staging.mjs";
const root = resolve(import.meta.dirname, "..");
const secret = () => randomBytes(32).toString("hex");
function fixture() {
  return {
    MERCHANT_TEST_CHECKOUT_ENABLED: "true",
    PAYMENT_CHECKOUT_STAGE: "isolated-staging",
    PAYMENT_CHECKOUT_BRIDGE_SECRET: secret(),
    JWT_SECRET: secret(),
    COOKIE_SECRET: secret(),
    AUTH_RATE_LIMIT_SECRET: secret(),
    AUTH_RATE_LIMIT_ENABLED: "true",
    IYZICO_TRUSTED_IP_HEADER: "x-real-ip",
    CHECKOUT_STAGING_EDGE_REVIEWED: "direct-https-loopback-only",
    GATEWAY_SETTINGS_DRAFT_ENABLED: "true",
    GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED: "true",
    GATEWAY_SETTINGS_OWNER_IDS: "user_test",
    PAYMENT_INSTALLATION_ID: "test-install",
    PAYMENT_CREDENTIAL_ACTIVE_KEY_ID: "k1",
    PAYMENT_CREDENTIAL_KEYS: JSON.stringify({
      k1: randomBytes(32).toString("base64"),
    }),
    STOREFRONT_HOST: "store.example.test",
    DASHBOARD_HOST: "admin.example.test",
    BACKEND_HOST: "api.example.test",
    COMPOSE_PROJECT_NAME: "test-shop",
    APP_IMAGE_TAG: "commit-fixture",
  };
}
test("strict isolated-staging policy rejects live/fallback/secrets, invalid keyrings, mixed flags and mail replay", () => {
  assert.deepEqual(validateCheckoutStaging(fixture()), []);
  assert.deepEqual(
    validateCheckoutStaging({
      ...fixture(),
      MOYASAR_WEBHOOK_ONBOARDING_ENABLED: "true",
    }),
    [],
  );
  for (const patch of [
    { PAYMENT_CHECKOUT_STAGE: "production" },
    { MERCHANT_TEST_CHECKOUT_ENABLED: "false" },
    { AUTH_RATE_LIMIT_ENABLED: "false" },
    { IYZICO_TRUSTED_IP_HEADER: "x-forwarded-for" },
    { GATEWAY_SETTINGS_OWNER_IDS: "user_one,user_two" },
    { STRIPE_API_KEY: "sk_live_forbidden" },
    { MOYASAR_NATIVE_TEST_CHECKOUT_ENABLED: "true" },
    { MOYASAR_WEBHOOK_ONBOARDING_ENABLED: "yes" },
    { NOWPAYMENTS_MERCHANT_CHECKOUT_ENABLED: "true" },
    { PAYMENT_REFUND_REQUEST_IP: "browser-value" },
    { MERCHANT_RETURNS_ENABLED: "true" },
    { CUSTOMER_RETURNS_ENABLED: "true" },
    { MERCHANT_PARTIAL_REFUNDS_ENABLED: "true" },
    { MERCHANT_ORDER_REFUND_RECONCILIATION_ENABLED: "true" },
    { ORDER_EMAIL_ENABLED: "true" },
    { ORDER_SHIPMENT_EMAIL_ENABLED: "true" },
    { PAYMENT_CREDENTIAL_KEYS: '{"k1":"invalid"}' },
    { APP_IMAGE_TAG: "latest" },
    { STOREFRONT_HOST: "https://wrong/path" },
  ])
    assert.ok(
      validateCheckoutStaging({ ...fixture(), ...patch }).length,
      Object.keys(patch).join(),
    );
  const env = fixture();
  env.PAYMENT_CREDENTIAL_KEYS = JSON.stringify({
    k1: Buffer.from(env.JWT_SECRET, "hex").toString("base64"),
  });
  assert.ok(validateCheckoutStaging(env).includes("PAYMENT_CREDENTIAL_KEYS"));
  const mail = {
    ...fixture(),
    MERCHANT_EMAIL_PROVIDER: "brevo",
    BREVO_API_KEY: "synthetic-only",
    MERCHANT_EMAIL_FROM: "sender@example.test",
    BREVO_EVENT_MONITORING_ENABLED: "true",
    BREVO_EVENT_WEBHOOK_TOKEN: secret(),
    ORDER_EMAIL_ENABLED: "true",
    ORDER_NATIVE_EMAIL_ENABLED: "true",
    ORDER_EMAIL_STORE_NAME: "Test",
    ORDER_EMAIL_START_AT: "2026-12-09T00:00:00.000Z",
    ORDER_NATIVE_EMAIL_START_AT: "2026-12-09T00:00:00.000Z",
  };
  assert.deepEqual(validateCheckoutStaging(mail), []);
  assert.ok(
    validateCheckoutStaging({
      ...mail,
      ORDER_EMAIL_START_AT: "2026-02-30T00:00:00.000Z",
    }).length,
  );
  assert.ok(
    validateCheckoutStaging({
      ...mail,
      BREVO_EVENT_MONITORING_ENABLED: "false",
    }).length,
  );
});
test("Moyasar challenge body parsers are unique and bounded without overriding payment inbox defaults", async () => {
  const source = await readFile(
    resolve(root, "apps/backend/src/api/middlewares.ts"),
    "utf8",
  );
  assert.equal(
    (source.match(/matcher: "\/integrations\/moyasar\/webhook"/g) || []).length,
    1,
  );
  assert.match(
    source,
    /matcher: "\/integrations\/moyasar\/webhook",\s*method: "POST",\s*bodyParser: \{ sizeLimit: "16kb" \}/,
  );
  assert.match(
    source,
    /matcher: "\/admin\/moyasar-webhook-onboarding",\s*method: "POST",\s*bodyParser: \{ sizeLimit: "4kb" \}/,
  );
  const base = await readFile(resolve(root, "deploy/compose.yaml"), "utf8");
  assert.match(base, /MOYASAR_WEBHOOK_INBOX_ENABLED: "false"/);
});
test("literal env parsing preserves keyring JSON but rejects interpolation, duplicates and oversized input", () => {
  const env = fixture();
  const text = Object.entries(env)
    .map(([k, v]) => `${k}='${v}'`)
    .join("\n");
  assert.deepEqual(
    validateCheckoutStaging(parsePrivateConfiguration(text)),
    [],
  );
  for (const text of [
    "A=one\nA=two",
    "A=${SHELL_VALUE}",
    "A=" + "x".repeat(65536),
  ])
    assert.throws(() => parsePrivateConfiguration(text));
});
test("checked-in overlay matches policy; base defaults and browser secret isolation are preserved", async () => {
  const raw = await readFile(
    resolve(root, "deploy/compose.checkout-staging.yaml"),
    "utf8",
  );
  assert.deepEqual(JSON.parse(raw.replace(/^#.*\n/, "")), overlay);
  for (const service of [
    "backend",
    "migrate",
    "migrate-fresh",
    "provision",
    "create-first-merchant",
    "install-checkout-staging",
  ])
    for (const key of backendKeys)
      assert.ok(
        key in overlay.services[service].environment,
        `${service}:${key}`,
      );
  for (const key of frontendKeys)
    assert.ok(key in overlay.services.storefront.environment);
  assert.equal(
    overlay.services.storefront.environment.PAYMENT_CREDENTIAL_KEYS,
    undefined,
  );
  assert.equal(
    overlay.services.storefront.environment.BREVO_API_KEY,
    undefined,
  );
  for (const s of Object.values(overlay.services)) {
    assert.equal(s.ports, undefined);
    assert.equal(s.volumes, undefined);
  }
  const base = await readFile(resolve(root, "deploy/compose.yaml"), "utf8");
  assert.match(base, /ORDER_NATIVE_EMAIL_ENABLED: "false"/);
  assert.doesNotMatch(base, /MERCHANT_TEST_CHECKOUT_ENABLED:/);
  assert.equal(
    overlay.services["install-checkout-staging"].extends.file,
    "compose.cloudpanel.yaml",
  );
});
test("validated mappings agree with actual backend and storefront configuration boundaries", async () => {
  const require = createRequire(
    new URL("../apps/backend/package.json", import.meta.url),
  );
  const env = fixture();
  const lib = "./.medusa/server/src/lib/";
  assert.equal(
    require(
      lib + "payment-connection/merchant-checkout.js",
    ).merchantCheckoutInstallation({
      ...env,
      PAYMENT_STOREFRONT_ORIGIN: `https://${env.STOREFRONT_HOST}`,
    }).configuration.origin,
    `https://${env.STOREFRONT_HOST}`,
  );
  assert.equal(
    require(lib + "payment-module-configuration.js").paymentModuleConfiguration(
      { ...env, PAYMENT_STOREFRONT_ORIGIN: `https://${env.STOREFRONT_HOST}` },
    )[0].options.providers.length,
    3,
  );
  const ts = require("typescript");
  const src = await readFile(
    resolve(root, "apps/storefront/lib/payment-release.ts"),
    "utf8",
  );
  const mod = { exports: {} };
  new Function(
    "exports",
    ts.transpileModule(src, {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText,
  )(mod.exports);
  assert.doesNotThrow(() => mod.exports.assertStorefrontPaymentRelease(env));
  assert.equal(mod.exports.storefrontPaymentReleaseAccepted, false);
});
test("operator wrapper validates before Docker, preserves exit codes and cannot forward arbitrary/destructive commands", async () => {
  const dir = await mkdtemp(resolve(root, ".local/package-cli-"));
  try {
    await mkdir(resolve(dir, "scripts/lib"), { recursive: true });
    await mkdir(resolve(dir, "deploy"));
    await mkdir(resolve(dir, "bin"));
    for (const file of [
      "scripts/compose-checkout-staging.mjs",
      "scripts/lib/checkout-staging.mjs",
    ])
      await copyFile(resolve(root, file), resolve(dir, file));
    const fake = resolve(dir, "bin/docker");
    await writeFile(
      fake,
      `#!/usr/bin/env node\nconst fs=require('node:fs');fs.writeFileSync(${JSON.stringify(resolve(dir, "argv.json"))},JSON.stringify({args:process.argv.slice(2),stage:process.env.PAYMENT_CHECKOUT_STAGE}));process.exit(7);\n`,
    );
    await chmod(fake, 0o700);
    const env = fixture();
    const path = resolve(dir, "deploy/.env");
    await writeFile(
      path,
      Object.entries(env)
        .map(([k, v]) => `${k}='${v}'`)
        .join("\n"),
      { mode: 0o600 },
    );
    const run = (args, extra = {}) =>
      spawnSync(
        process.execPath,
        [resolve(dir, "scripts/compose-checkout-staging.mjs"), ...args],
        {
          encoding: "utf8",
          env: {
            PATH: resolve(dir, "bin") + ":" + process.env.PATH,
            PAYMENT_CHECKOUT_STAGE: "production",
            ...extra,
          },
        },
      );
    assert.equal(run(["preflight"]).status, 0);
    assert.equal(run(["up"]).status, 1);
    assert.equal(run(["down", "-v"]).status, 1);
    assert.equal(run(["upgrade-guards"]).status, 1);
    assert.equal(
      run(["upgrade-guards"], {
        CHECKOUT_STAGING_ACTION_CONFIRM: "reviewed-project-snapshot-and-edge",
      }).status,
      1,
    );
    assert.equal(run(["assess-upgrade"]).status, 7);
    let upgradeCapture = JSON.parse(
      await readFile(resolve(dir, "argv.json"), "utf8"),
    );
    assert.equal(upgradeCapture.args.at(-1), "assess-checkout-upgrade");
    assert.equal(
      run(["upgrade-guards"], {
        CHECKOUT_STAGING_ACTION_CONFIRM: "reviewed-project-snapshot-and-edge",
        CHECKOUT_STAGING_UPGRADE_CONFIRM:
          "offline-restorable-backup-preserve-unpaid-carts-native-2.23.2",
      }).status,
      7,
    );
    upgradeCapture = JSON.parse(
      await readFile(resolve(dir, "argv.json"), "utf8"),
    );
    assert.equal(upgradeCapture.args.at(-1), "upgrade-checkout-staging");
    assert.ok(upgradeCapture.args.includes("--no-deps"));
    assert.equal(run(["config"]).status, 7);
    let capture = JSON.parse(await readFile(resolve(dir, "argv.json"), "utf8"));
    assert.equal(capture.stage, "isolated-staging");
    assert.deepEqual(capture.args.slice(-2), ["config", "--quiet"]);
    assert.ok(
      capture.args.includes(resolve(dir, "deploy/compose.cloudpanel.yaml")),
    );
    assert.ok(!capture.args.includes(resolve(dir, "deploy/compose.yaml")));
    assert.equal(
      run(["install-guards"], {
        CHECKOUT_STAGING_ACTION_CONFIRM: "reviewed-project-snapshot-and-edge",
      }).status,
      7,
    );
    capture = JSON.parse(await readFile(resolve(dir, "argv.json"), "utf8"));
    assert.ok(capture.args.includes("--no-deps"));
    assert.ok(
      capture.args.includes(
        "CHECKOUT_STAGING_INSTALL_CONFIRM=fresh-offline-conventional-staging-native-2.23.2",
      ),
    );
    assert.equal(
      run(["up"], {
        CHECKOUT_STAGING_ACTION_CONFIRM: "reviewed-project-snapshot-and-edge",
      }).status,
      7,
    );
    capture = JSON.parse(await readFile(resolve(dir, "argv.json"), "utf8"));
    assert.equal(capture.args.at(-1), "verify-checkout-staging");
    assert.ok(
      !capture.args.includes("up"),
      "failed guard precheck must prevent application startup",
    );
    await writeFile(
      fake,
      `#!/usr/bin/env node
const fs=require('node:fs');const args=process.argv.slice(2);fs.writeFileSync(${JSON.stringify(resolve(dir, "argv.json"))},JSON.stringify({args}));process.exit(args.at(-1)==='verify-checkout-staging'?0:7);
`,
    );
    assert.equal(
      run(["up"], {
        CHECKOUT_STAGING_ACTION_CONFIRM: "reviewed-project-snapshot-and-edge",
      }).status,
      7,
    );
    capture = JSON.parse(await readFile(resolve(dir, "argv.json"), "utf8"));
    assert.ok(capture.args.includes("up"));
    assert.ok(capture.args.includes("--no-build"));
    assert.deepEqual(capture.args.slice(-3), [
      "backend",
      "storefront",
      "dashboard",
    ]);
    await chmod(path, 0o644);
    assert.equal(run(["config"]).status, 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
