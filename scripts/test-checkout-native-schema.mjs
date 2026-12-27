import assert from "node:assert/strict";
// Explicit isolated native-schema spike. No existing .env/DB, seed, users, provider or merchant data.
import EmbeddedPostgres from "embedded-postgres";
import {
  mkdir,
  mkdtemp,
  writeFile,
  symlink,
  rm,
  copyFile,
  readFile,
} from "node:fs/promises";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
const root = resolve(import.meta.dirname, "..");
const backend = createRequire(resolve(root, "apps/backend/package.json"));
const { knex } = backend("@medusajs/framework/mikro-orm/knex");
const { observeCheckoutPersistence } = backend(
  "./.medusa/server/src/lib/checkout-persistence/observe.js",
);
await mkdir(resolve(root, ".local"), { recursive: true, mode: 0o700 });
const temporary = await mkdtemp(
  resolve(root, ".local/checkout-native-schema-"),
);
const listener = createServer();
await new Promise((ok, fail) => {
  listener.once("error", fail);
  listener.listen(0, "127.0.0.1", ok);
});
const port = listener.address().port;
await new Promise((ok, fail) =>
  listener.close((err) => (err ? fail(err) : ok())),
);
const password = randomBytes(24).toString("hex");
const pg = new EmbeddedPostgres({
  databaseDir: resolve(temporary, "data"),
  user: "schema_test",
  password,
  port,
  persistent: process.env.CHECKOUT_RESTORE_DRILL === "true",
  initdbFlags: ["--locale=C", "--lc-messages=C", "--encoding=UTF8"],
  postgresFlags: ["-h", "127.0.0.1"],
  onLog() {},
  onError() {},
});
let db,
  started = false;
try {
  await pg.initialise();
  await pg.start();
  started = true;
  const project = resolve(temporary, "project");
  await mkdir(project);
  await symlink(
    resolve(root, "apps/backend/node_modules"),
    resolve(project, "node_modules"),
    "dir",
  );
  await writeFile(
    resolve(project, "package.json"),
    JSON.stringify({
      name: "isolated-checkout-schema",
      version: "0.0.0",
      private: true,
      dependencies: {
        "@medusajs/medusa": backend("@medusajs/medusa/package.json").version,
      },
    }),
  );
  const typeFixture = resolve(project, "native-order-input.ts");
  await copyFile(
    resolve(root, "scripts/fixtures/native-order-input.ts"),
    typeFixture,
  );
  const ts = backend("typescript");
  const program = ts.createProgram([typeFixture], {
    noEmit: true,
    skipLibCheck: true,
    strict: true,
    types: [],
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.Node16,
    moduleResolution: ts.ModuleResolutionKind.Node16,
  });
  const diagnostics = ts.getPreEmitDiagnostics(program);
  assert.equal(
    diagnostics.length,
    0,
    ts.formatDiagnosticsWithColorAndContext(diagnostics, {
      getCanonicalFileName: (f) => f,
      getCurrentDirectory: () => project,
      getNewLine: () => "\n",
    }),
  );
  const databaseUrl = `postgres://schema_test:${password}@127.0.0.1:${port}/postgres`;
  // No loadEnv call; scratch directory contains no .env. Only an explicit synthetic env is passed.
  await writeFile(
    resolve(project, "medusa-config.js"),
    `const {defineConfig}=require('@medusajs/framework/utils'); module.exports=defineConfig({admin:{disable:true},projectConfig:{databaseUrl:process.env.DATABASE_URL,http:{storeCors:'https://store.example.test',adminCors:'https://dashboard.example.test',authCors:'https://dashboard.example.test',jwtSecret:process.env.JWT_SECRET,cookieSecret:process.env.COOKIE_SECRET}},modules:[${process.env.CHECKOUT_FISCAL_SANDBOX_ONLY === "true" ? `{resolve:${JSON.stringify(resolve(root, "apps/backend/.medusa/server/src/modules/zatca"))}},` : ""}{resolve:${JSON.stringify(resolve(root, "apps/backend/.medusa/server/src/modules/merchant-security"))}},{resolve:"@medusajs/medusa/fulfillment",options:{providers:[{resolve:"@medusajs/medusa/fulfillment-manual",id:"manual"}]}},{resolve:"@medusajs/medusa/payment",dependencies:["paymentLedger"],options:{providers:[{resolve:${JSON.stringify(backend.resolve("@medusajs/payment-stripe"))},id:"stripe",options:{apiKey:"sk_test_syntheticNative",webhookSecret:"whsec_syntheticNative",capture:false,automaticPaymentMethods:true}},{resolve:${JSON.stringify(resolve(root, "apps/backend/.medusa/server/src/modules/moyasar"))},id:"moyasar",options:{secretKey:"sk_test_syntheticNative",publishableKey:"pk_test_syntheticNative",bindingSecret:"synthetic-independent-moyasar-binding-secret",webhookSecret:"synthetic-moyasar-webhook-secret",callbackUrl:"https://store.example.test/en/moyasar-return",capture:false,methods:["creditcard","stcpay"]}},{resolve:${JSON.stringify(resolve(root, "apps/backend/.medusa/server/src/modules/iyzico"))},id:"iyzico",options:{apiKey:"synthetic_test_iyzico_api",secretKey:"synthetic_test_iyzico_secret",bindingSecret:"synthetic-independent-iyzico-binding-secret",environment:"test",refundIp:"192.0.2.1",callbackUrl:"https://store.example.test/api/iyzico-return"}}]}},{resolve:"@medusajs/medusa/notification",options:{providers:[{resolve:${JSON.stringify(resolve(root, "apps/backend/.medusa/server/src/modules/brevo-notifications"))},id:"brevo",options:{channels:["email"],apiKey:"synthetic-native-email-only",from:"sender@example.test"}}]}},{resolve:${JSON.stringify(resolve(root, "apps/backend/.medusa/server/src/modules/payment-ledger"))}},{resolve:${JSON.stringify(resolve(root, "apps/backend/.medusa/server/src/modules/gateway-settings"))}}]});`,
  );
  async function runMedusa(args, name, fixtureEnv = {}) {
    const logs = [];
    const exit = await new Promise((ok, fail) => {
      const child = spawn(
        resolve(root, "apps/backend/node_modules/.bin/medusa"),
        args,
        {
          cwd: project,
          env: {
            PATH: process.env.PATH,
            HOME: process.env.HOME,
            NODE_ENV: "test",
            ...(process.env.CHECKOUT_SHARED_BROWSER === "true"
              ? { CHECKOUT_SHARED_BROWSER_ROOT: root }
              : {}),
            MEDUSA_DISABLE_TELEMETRY: "true",
            DATABASE_URL: databaseUrl,
            JWT_SECRET: randomBytes(32).toString("hex"),
            COOKIE_SECRET: randomBytes(32).toString("hex"),
            ...fixtureEnv,
            CHECKOUT_NATIVE_PROBE_DIR: project,
            CHECKOUT_MERCHANT_MODULE_ROOT: resolve(
              root,
              "apps/backend/.medusa/server/src",
            ),
            CHECKOUT_IYZICO_PROJECTION_MODULE: resolve(
              root,
              "apps/backend/.medusa/server/src/lib/native-iyzico-projection.js",
            ),
            CHECKOUT_ORDER_QUOTE_MODULE: resolve(
              root,
              "apps/backend/.medusa/server/src/lib/checkout-persistence/order-quote.js",
            ),
          },
          stdio: ["ignore", "pipe", "pipe"],
          detached: process.platform !== "win32",
        },
      );
      let hardTimer;
      const stop = (signal) => {
        try {
          if (process.platform === "win32") child.kill(signal);
          else process.kill(-child.pid, signal);
        } catch (error) {
          if (error.code !== "ESRCH") throw error;
        }
      };
      const timer = setTimeout(
        () => {
          stop("SIGTERM");
          hardTimer = setTimeout(() => stop("SIGKILL"), 5000);
        },
        process.env.CHECKOUT_SHARED_BROWSER === "true" ? 600000 : 90000,
      );
      for (const stream of [child.stdout, child.stderr])
        stream.on("data", (data) => logs.push(data.toString()));
      child.once("error", (err) => {
        clearTimeout(timer);
        clearTimeout(hardTimer);
        fail(err);
      });
      child.once("close", (code) => {
        clearTimeout(timer);
        clearTimeout(hardTimer);
        ok(code);
      });
    });
    await writeFile(
      resolve(root, `.local/checkout-native-schema-${name}.log`),
      logs.join(""),
      { mode: 0o600 },
    );
    if (exit !== 0)
      throw Error(
        `Isolated native ${name} failed; see ignored .local/checkout-native-schema-${name}.log`,
      );
  }
  await runMedusa(["db:migrate"], "migration");
  await copyFile(
    resolve(root, "scripts/fixtures/native-preserved-merchant.cjs"),
    resolve(project, "native-preserved-merchant.cjs"),
  );
  const dedicatedFixture =
    process.env.CHECKOUT_FISCAL_SANDBOX_ONLY === "true"
      ? "native-fiscal-sandbox"
      : process.env.CHECKOUT_RESTORE_DRILL === "true"
        ? "native-restored-upgrade"
        : process.env.CHECKOUT_PACKAGE_UPGRADE_ONLY === "true"
          ? "native-checkout-upgrade"
          : process.env.CHECKOUT_MOYASAR_ONBOARDING_ONLY === "true"
            ? "native-moyasar-onboarding"
            : process.env.CHECKOUT_PACKAGE_INSTALL_ONLY === "true"
              ? "native-checkout-package"
              : null;
  if (process.env.CHECKOUT_PRODUCTION_SECURITY_ONLY === "true") {
    await copyFile(
      resolve(root, "scripts/fixtures/native-production-security.cjs"),
      resolve(project, "native-production-security.cjs"),
    );
    const env = {
      NODE_ENV: "production",
      AUTH_RATE_LIMIT_ENABLED: "true",
      MERCHANT_AUTH_SECURITY_ENABLED: "true",
      CUSTOMER_AUTH_SECURITY_ENABLED: "true",
      ...Object.fromEntries(
        [
          "JWT_SECRET",
          "COOKIE_SECRET",
          "AUTH_RATE_LIMIT_SECRET",
          "MERCHANT_AUTH_BRIDGE_SECRET",
          "CUSTOMER_AUTH_BRIDGE_SECRET",
        ].map((key) => [key, randomBytes(32).toString("hex")]),
      ),
      MERCHANT_DASHBOARD_ORIGIN: "https://admin.synthetic-merchant.com",
      CUSTOMER_STOREFRONT_ORIGIN: "https://store.synthetic-merchant.com",
      // Deliberately not used by the isolated project: this verifies configuration
      // admission, NOT Redis connectivity or public-origin/edge acceptance.
      REDIS_URL: "redis://:synthetic-private-password@redis:6379",
    };
    const marker = resolve(project, "production-security-reached");
    for (const [name, changes] of [
      ["disabled", { CUSTOMER_AUTH_SECURITY_ENABLED: "false" }],
      ["secret", { JWT_SECRET: "PRIVATE_BOOT_SENTINEL" }],
      ["reuse", { COOKIE_SECRET: env.JWT_SECRET }],
    ]) {
      await rm(marker, { force: true });
      await assert.rejects(
        runMedusa(
          ["exec", "./native-production-security.cjs"],
          "production-" + name,
          { ...env, ...changes },
        ),
        /failed/,
      );
      const log = await readFile(
        resolve(root, `.local/checkout-native-schema-production-${name}.log`),
        "utf8",
      );
      assert.ok(log.includes("Unsafe production runtime configuration"));
      assert.equal(log.includes("PRIVATE_BOOT_SENTINEL"), false);
      await assert.rejects(readFile(marker), { code: "ENOENT" });
    }
    await runMedusa(
      ["exec", "./native-production-security.cjs"],
      "production-configured",
      env,
    );
    assert.equal(await readFile(marker, "utf8"), "reached");
    console.log(
      "PASS: actual native module startup refuses disabled security/placeholder/reused secrets before command execution, and admits configured production mode. Synthetic origins/cache URL only; no edge/Redis/provider acceptance.",
    );
  } else if (process.env.CHECKOUT_INDEPENDENT_INSTALLS_ONLY === "true") {
    await copyFile(
      resolve(root, "scripts/fixtures/native-independent-install.cjs"),
      resolve(project, "native-independent-install.cjs"),
    );
    const independent = (brand, url) => ({
      DATABASE_URL: url,
      JWT_SECRET: randomBytes(32).toString("hex"),
      COOKIE_SECRET: randomBytes(32).toString("hex"),
      AUTH_RATE_LIMIT_ENABLED: "true",
      AUTH_RATE_LIMIT_SECRET: randomBytes(32).toString("hex"),
      MERCHANT_AUTH_SECURITY_ENABLED: "true",
      CUSTOMER_AUTH_SECURITY_ENABLED: "true",
      INDEPENDENT_BRAND: brand,
    });
    const first = independent("cedar", databaseUrl);
    const secondUrl = new URL(databaseUrl);
    secondUrl.pathname = "/independent_linen";
    const second = independent("linen", secondUrl.href);
    db = knex({
      client: "pg",
      connection: databaseUrl,
      pool: { min: 0, max: 2 },
    });
    await db.raw("create database independent_linen");
    await runMedusa(
      ["exec", "./native-independent-install.cjs"],
      "independent-cedar",
      first,
    );
    await runMedusa(["db:migrate"], "independent-linen-migrate", second);
    await runMedusa(
      ["exec", "./native-independent-install.cjs"],
      "independent-linen",
      second,
    );
    await runMedusa(
      ["exec", "./native-independent-install.cjs"],
      "independent-cedar-recheck",
      { ...first, INDEPENDENT_VERIFY_ONLY: "true" },
    );
    console.log(
      "PASS: two independently provisioned/rebranded native databases from identical application source; HTTP credentials and catalog isolated in both directions. No Docker/provider/deployed acceptance.",
    );
  } else if (dedicatedFixture) {
    await copyFile(
      resolve(root, `scripts/fixtures/${dedicatedFixture}.cjs`),
      resolve(project, `${dedicatedFixture}.cjs`),
    );
    if (process.env.CHECKOUT_RESTORE_DRILL === "true") {
      const { runLocalRestoreDrill } =
        await import("./lib/local-restore-drill.mjs");
      await runLocalRestoreDrill({
        temporary,
        project,
        pg,
        port,
        password,
        runMedusa,
      });
    } else
      await runMedusa(["exec", `./${dedicatedFixture}.cjs`], dedicatedFixture);
    console.log(`PASS: isolated ${dedicatedFixture}`);
  } else {
    await copyFile(
      resolve(root, "tests/fixtures/locked-settlement-read.cjs"),
      resolve(project, "locked-settlement-read.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-order-boundary.cjs"),
      resolve(project, "native-order-boundary.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-order-admission.cjs"),
      resolve(project, "native-order-admission.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-order-quote.cjs"),
      resolve(project, "native-order-quote.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-order-quote-cases.cjs"),
      resolve(project, "native-order-quote-cases.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-cart-freeze.cjs"),
      resolve(project, "native-cart-freeze.cjs"),
    );
    for (const name of [
      "native-order-crash.cjs",
      "native-order-crash-worker.cjs",
    ])
      await copyFile(
        resolve(root, "scripts/fixtures", name),
        resolve(project, name),
      );
    await copyFile(
      resolve(root, "scripts/fixtures/native-cart-order-quote.cjs"),
      resolve(project, "native-cart-order-quote.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-cart-order-admission.cjs"),
      resolve(project, "native-cart-order-admission.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-admission-integration.cjs"),
      resolve(project, "native-admission-integration.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-freeze-reconnect.cjs"),
      resolve(project, "native-freeze-reconnect.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-stripe-checkout.cjs"),
      resolve(project, "native-stripe-checkout.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-moyasar-checkout.cjs"),
      resolve(project, "native-moyasar-checkout.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-iyzico-checkout.cjs"),
      resolve(project, "native-iyzico-checkout.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-iyzico-handoff.cjs"),
      resolve(project, "native-iyzico-handoff.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-captured-email.cjs"),
      resolve(project, "native-captured-email.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-refund-email.cjs"),
      resolve(project, "native-refund-email.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-bulk-import.cjs"),
      resolve(project, "native-bulk-import.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-report-jobs.cjs"),
      resolve(project, "native-report-jobs.cjs"),
    );
    await runMedusa(["exec", "./native-bulk-import.cjs"], "bulk-import");
    await copyFile(
      resolve(root, "scripts/fixtures/native-market-tax.cjs"),
      resolve(project, "native-market-tax.cjs"),
    );
    await runMedusa(["exec", "./native-market-tax.cjs"], "market-tax");
    await copyFile(
      resolve(root, "scripts/fixtures/native-merchant-customers.cjs"),
      resolve(project, "native-merchant-customers.cjs"),
    );
    await runMedusa(
      ["exec", "./native-merchant-customers.cjs"],
      "merchant-customers",
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-merchant-taxonomy.cjs"),
      resolve(project, "native-merchant-taxonomy.cjs"),
    );
    await runMedusa(
      ["exec", "./native-merchant-taxonomy.cjs"],
      "merchant-taxonomy",
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-customer-editor.cjs"),
      resolve(project, "native-customer-editor.cjs"),
    );
    await runMedusa(
      ["exec", "./native-customer-editor.cjs"],
      "customer-editor",
    );
    await runMedusa(["exec", "./native-order-boundary.cjs"], "order");
    // Reload the real payment module with merchant adapters, using the same disposable schema.
    const configPath = resolve(project, "medusa-config.js");
    const configOriginal = await readFile(configPath, "utf8");
    const merchantConfigObject = createRequire(configPath)(configPath);
    const merchantModule = Object.values(merchantConfigObject.modules).find(
      (mod) => mod.resolve === "@medusajs/medusa/payment",
    );
    merchantModule.dependencies = [
      "paymentLedger",
      "gatewaySettings",
      "locking",
    ];
    merchantModule.options.providers = [
      "stripe",
      "iyzico",
      "moyasar",
      "nowpayments",
    ].map((gateway) => ({
      resolve: resolve(
        root,
        "apps/backend/.medusa/server/src/modules/merchant-payments",
        gateway,
      ),
      id: gateway,
      options: {},
    }));
    merchantConfigObject.projectConfig.databaseUrl = databaseUrl;
    merchantConfigObject.projectConfig.http.jwtSecret =
      randomBytes(32).toString("hex");
    merchantConfigObject.projectConfig.http.cookieSecret =
      randomBytes(32).toString("hex");
    const merchantConfig =
      "module.exports=" + JSON.stringify(merchantConfigObject) + ";";
    await writeFile(configPath, merchantConfig);
    await copyFile(
      resolve(root, "scripts/fixtures/native-regional-partial-refunds.cjs"),
      resolve(project, "native-regional-partial-refunds.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-partial-refunds.cjs"),
      resolve(project, "native-partial-refunds.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-merchant-selection.cjs"),
      resolve(project, "native-merchant-selection.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-order-reviews.cjs"),
      resolve(project, "native-order-reviews.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-partial-dispatch.cjs"),
      resolve(project, "native-partial-dispatch.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-order-delivery.cjs"),
      resolve(project, "native-order-delivery.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-nowpayments-merchant.cjs"),
      resolve(project, "native-nowpayments-merchant.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-conventional-shipping.cjs"),
      resolve(project, "native-conventional-shipping.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-merchant-refunds.cjs"),
      resolve(project, "native-merchant-refunds.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-regional-refunds.cjs"),
      resolve(project, "native-regional-refunds.cjs"),
    );
    await writeFile(
      resolve(project, "merchant-acceptance.cjs"),
      'exports.default=async function(args){await require("./native-merchant-selection.cjs")(args);await require("./native-nowpayments-merchant.cjs")(args);await require("./native-merchant-refunds.cjs")(args);await require("./native-regional-refunds.cjs")(args)};',
    );
    await runMedusa(
      ["exec", "./merchant-acceptance.cjs"],
      "merchant-selection",
    );
    const notificationModule = Object.values(merchantConfigObject.modules).find(
      (mod) => mod.resolve === "@medusajs/medusa/notification",
    );
    notificationModule.options.providers = [
      {
        resolve: resolve(
          root,
          "apps/backend/.medusa/server/src/modules/sendgrid-notifications",
        ),
        id: "sendgrid",
        options: {
          channels: ["email"],
          apiKey: "SG.synthetic-not-live",
          from: "sender@example.test",
        },
      },
    ];
    await writeFile(
      configPath,
      "module.exports=" + JSON.stringify(merchantConfigObject) + ";",
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-notification-provider.cjs"),
      resolve(project, "native-notification-provider.cjs"),
    );
    await runMedusa(
      ["exec", "./native-notification-provider.cjs"],
      "notification-provider",
    );
    await writeFile(configPath, configOriginal);
    await copyFile(
      resolve(root, "scripts/fixtures/native-customer-product-journeys.cjs"),
      resolve(project, "native-customer-product-journeys.cjs"),
    );
    await copyFile(
      resolve(root, "scripts/fixtures/native-password-change.cjs"),
      resolve(project, "native-password-change.cjs"),
    );
    await runMedusa(
      ["exec", "./native-customer-product-journeys.cjs"],
      "customer-product-journeys",
    );
    const nativeOrderProbe = JSON.parse(
      await readFile(resolve(project, "native-order-result.json"), "utf8"),
    );
    db = knex({
      client: "pg",
      connection: {
        host: "127.0.0.1",
        port,
        user: "schema_test",
        password,
        database: "postgres",
      },
      pool: { min: 0, max: 2 },
    });
    const report = await observeCheckoutPersistence(db);
    const tables = await db("information_schema.tables")
      .select("table_name")
      .where({ table_schema: "public", table_type: "BASE TABLE" })
      .orderBy("table_name");
    const { rows: nativeLinkIndexes } = await db.raw(
      `select indexdef from pg_indexes where schemaname='public' and tablename='order_cart' order by indexname`,
    );
    const { rows: nativeLinkConstraints } = await db.raw(
      `select conname, pg_get_constraintdef(oid) as definition from pg_constraint where conrelid='public.order_cart'::regclass order by conname`,
    );
    let duplicateNativeLinksAccepted = false;
    const rollback = new Error(
      "rollback synthetic native-link characterization",
    );
    try {
      await db.transaction(async (trx) => {
        await trx("order_cart").insert([
          {
            id: "ordcart_schemafixture1",
            cart_id: "cart_schemafixture",
            order_id: "order_schemafixture1",
          },
          {
            id: "ordcart_schemafixture2",
            cart_id: "cart_schemafixture",
            order_id: "order_schemafixture2",
          },
        ]);
        duplicateNativeLinksAccepted =
          Number(
            (
              await trx("order_cart")
                .where({ cart_id: "cart_schemafixture" })
                .count("* as n")
                .first()
            ).n,
          ) === 2;
        throw rollback;
      });
    } catch (error) {
      if (error !== rollback) throw error;
    }
    if (
      (await db("order_cart").where({ cart_id: "cart_schemafixture" })).length
    )
      throw Error("Synthetic link rollback failed");
    assert.equal(
      report.base_schema_compatible,
      true,
      "Native schema contract changed",
    );
    assert.equal(
      report.all_history_unique.native_order_per_cart,
      false,
      "Revisit native-link characterization after uniqueness changes",
    );
    assert.equal(
      duplicateNativeLinksAccepted,
      true,
      "Expected pinned native-link uniqueness gap not reproduced",
    );
    for (const key of [
      "completion_per_cart",
      "completion_per_session",
      "completion_per_workflow",
    ])
      assert.equal(
        report.all_history_unique[key],
        true,
        `Missing ledger history index: ${key}`,
      );
    const safe = {
      scope: "fresh-disposable-cluster-only",
      medusa_version: backend("@medusajs/medusa/package.json").version,
      report,
      public_create_order_id_type_check: "caller_id_not_supported",
      native_order_probe: nativeOrderProbe,
      characterization: {
        duplicate_native_links_accepted: duplicateNativeLinksAccepted,
        rolled_back: true,
        indexes: nativeLinkIndexes,
        constraints: nativeLinkConstraints,
      },
      table_names: tables.map((row) => row.table_name),
    };
    await writeFile(
      resolve(root, ".local/checkout-native-schema-report.json"),
      JSON.stringify(safe, null, 2) + "\n",
      { mode: 0o600 },
    );
    console.log(
      JSON.stringify(
        {
          scope: safe.scope,
          medusa_version: safe.medusa_version,
          catalog_report: report,
          public_create_order_id_type_check:
            safe.public_create_order_id_type_check,
          native_order_probe: nativeOrderProbe,
          characterization: safe.characterization,
        },
        null,
        2,
      ),
    );
  }
} finally {
  if (db) await db.destroy();
  if (started) await pg.stop();
  await rm(temporary, { recursive: true, force: true });
}
