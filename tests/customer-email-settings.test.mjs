import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtemp, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer } from "node:net";
import { randomBytes } from "node:crypto";
import EmbeddedPostgres from "embedded-postgres";
const require = createRequire(
  new URL("../apps/backend/package.json", import.meta.url),
);
const base = "./.medusa/server/src/";
const settings = require(base + "lib/customer-email/provider-settings.js");
const { probeCustomerEmailSender } = require(
  base + "lib/customer-email/provider-probe.js",
);
const runtime = require(base + "lib/customer-email/configuration.js");
const customerSubscriber = require(
  base + "subscribers/customer-auth-email.js",
).default;
const { sealMerchantMail, openMerchantMail } = require(
  base + "lib/merchant-email/queue.js",
);
const { openCredential } = require(base + "lib/payment-connection/vault.js");
const { knex } = require("@medusajs/framework/mikro-orm/knex");
const Migration = require(
  base + "modules/merchant-security/migrations/Migration20261226000100.js",
).Migration20261226000100;
const LimitMigration = require(
  base + "modules/merchant-security/migrations/Migration20261216074650.js",
).Migration20261216074650;
const cmd = (operation, revision, extra = {}) => ({
  operation,
  revision,
  password: "synthetic-password-only",
  confirm: true,
  ...extra,
});
const save = (revision, extra = {}) =>
  cmd("save", revision, {
    provider: "brevo",
    sender: "sender@example.test",
    api_key: "synthetic-no-network-api-key",
    ...extra,
  });
test("strict commands reject unknown data, missing confirmation, invalid revision and secret-bearing check operations", () => {
  assert.equal(settings.emailSettingsCommand(save(0)).operation, "save");
  for (const bad of [
    null,
    [],
    save(-1),
    save(0, { revision: 0.5 }),
    save(0, { confirm: false }),
    save(0, { provider: "smtp" }),
    save(0, { sender: "bad\r\nsender@example.test" }),
    save(0, { api_key: "has spaces in secret" }),
    save(0, { api_key: "x".repeat(513) }),
    save(0, { password: "" }),
    save(0, { mfa_code: "abc" }),
    save(0, { unexpected: true }),
    cmd("check", 0, { api_key: "must-not-accept" }),
    cmd("activate", 0, { sender: "different@example.test" }),
  ])
    assert.throws(() => settings.emailSettingsCommand(bad));
});
test("fixed-origin sender checks require exact verified sender, bounded JSON, no redirects/retries and do not send mail", async () => {
  for (const provider of ["brevo", "sendgrid"]) {
    const cfg = {
      provider,
      key: "synthetic-never-live",
      from: "sender@example.test",
    };
    let calls = 0;
    await probeCustomerEmailSender(cfg, async (url, options) => {
      calls++;
      assert.equal(options.method, "GET");
      assert.equal(options.redirect, "error");
      assert.equal(
        url,
        provider === "brevo"
          ? "https://api.brevo.com/v3/senders"
          : "https://api.sendgrid.com/v3/verified_senders",
      );
      assert.equal(options.body, undefined);
      return Response.json(
        provider === "brevo"
          ? { senders: [{ email: "SENDER@example.test", active: true }] }
          : {
              results: [{ from_email: "sender@example.test", verified: true }],
            },
      );
    });
    assert.equal(calls, 1);
    for (const body of [
      null,
      {},
      provider === "brevo"
        ? { senders: [{ email: cfg.from, active: false }] }
        : { results: [{ from_email: cfg.from, verified: false }] },
      provider === "brevo"
        ? { senders: [{ email: "other@example.test", active: true }] }
        : { results: [{ from_email: "other@example.test", verified: true }] },
    ])
      await assert.rejects(
        probeCustomerEmailSender(cfg, async () => Response.json(body)),
      );
    await assert.rejects(
      probeCustomerEmailSender(
        cfg,
        async () =>
          new Response("x".repeat(65537), {
            headers: { "content-type": "application/json" },
          }),
      ),
    );
    await assert.rejects(
      probeCustomerEmailSender(
        cfg,
        async () =>
          new Response("{}", {
            status: 401,
            headers: { "content-type": "application/json" },
          }),
      ),
    );
    await assert.rejects(
      probeCustomerEmailSender(
        cfg,
        async () =>
          new Response("{}", { headers: { "content-type": "text/html" } }),
      ),
    );
  }
});
test("real PostgreSQL configuration lifecycle, sealed secrets, concurrent revisions, activation admission, disabled no fallback, queue compatibility and rollback", async () => {
  const dir = await mkdtemp(resolve(".local/customer-email-settings-"));
  const listener = createServer();
  await new Promise((ok) => listener.listen(0, "127.0.0.1", ok));
  const port = listener.address().port;
  await new Promise((ok) => listener.close(ok));
  const password = randomBytes(24).toString("hex");
  const pg = new EmbeddedPostgres({
    databaseDir: resolve(dir, "data"),
    user: "email_settings_test",
    password,
    port,
    persistent: false,
    initdbFlags: ["--locale=C", "--lc-messages=C", "--encoding=UTF8"],
    postgresFlags: ["-h", "127.0.0.1"],
    onLog() {},
    onError() {},
  });
  const env = {
    EMAIL_PROVIDER_SETTINGS_ENABLED: "true",
    PAYMENT_INSTALLATION_ID: "email-test-install",
    PAYMENT_CREDENTIAL_ACTIVE_KEY_ID: "k1",
    PAYMENT_CREDENTIAL_KEYS: JSON.stringify({
      k1: randomBytes(32).toString("base64"),
    }),
    CUSTOMER_AUTH_EMAIL_ENABLED: "false",
    CUSTOMER_AUTH_SECURITY_ENABLED: "true",
    CUSTOMER_AUTH_BRIDGE_SECRET: randomBytes(32).toString("hex"),
    CUSTOMER_STOREFRONT_ORIGIN: "https://store.example.test",
    REDIS_URL: "redis://synthetic-not-contacted",
    MERCHANT_EMAIL_PROVIDER: "brevo",
    BREVO_API_KEY: "legacy-synthetic-do-not-fallback",
    MERCHANT_EMAIL_FROM: "legacy@example.test",
  };
  const old = Object.fromEntries(
    Object.keys(env).map((k) => [k, process.env[k]]),
  );
  Object.assign(process.env, env);
  let db,
    started = false;
  try {
    await pg.initialise();
    await pg.start();
    started = true;
    db = knex({
      client: "pg",
      connection: {
        host: "127.0.0.1",
        port,
        user: "email_settings_test",
        password,
        database: "postgres",
      },
      pool: { min: 0, max: 6 },
    });
    for (const M of [LimitMigration, Migration]) {
      const migration = new M();
      await migration.up();
      for (const sql of migration.getQueries()) await db.raw(sql);
    }
    const scope = {
      resolve(key) {
        if (key === "__pg_connection__") return db;
        throw Error("Unexpected dependency " + key);
      },
    };
    const actor = "user_syntheticOwner";
    assert.deepEqual(await settings.readCustomerEmailSettings(scope), {
      revision: 0,
      state: "unconfigured",
      provider: null,
      sender: "",
      checked_at: null,
    });
    assert.equal(
      (await settings.customerEmailDelivery(scope)).from,
      "legacy@example.test",
    );
    const attempts = await Promise.allSettled([
      settings.changeCustomerEmailSettings(scope, actor, save(0)),
      settings.changeCustomerEmailSettings(
        scope,
        actor,
        save(0, { sender: "other@example.test" }),
      ),
    ]);
    assert.equal(attempts.filter((x) => x.status === "fulfilled").length, 1);
    let current = await settings.readCustomerEmailSettings(scope);
    assert.equal(current.revision, 1);
    assert.equal(current.state, "configured");
    let row = await db("customer_email_connection").first();
    assert.ok(!JSON.stringify(row).includes("synthetic-no-network-api-key"));
    assert.ok(!JSON.stringify(current).includes("ciphertext"));
    assert.equal(row.credential.schema, 1);
    const context = {
      installation: row.installation,
      version: row.version,
      field: "email_api_key",
      emailProvider: row.provider,
      emailFrom: row.sender,
    };
    assert.equal(
      openCredential(row.credential, context),
      "synthetic-no-network-api-key",
    );
    for (const patch of [
      { emailProvider: "sendgrid" },
      { emailFrom: "other@example.test" },
      { field: "api_key" },
    ])
      assert.throws(() =>
        openCredential(row.credential, { ...context, ...patch }),
      );
    await assert.rejects(settings.customerEmailDelivery(scope));
    await assert.rejects(
      settings.changeCustomerEmailSettings(scope, actor, cmd("activate", 1)),
    );
    await assert.rejects(
      settings.changeCustomerEmailSettings(
        scope,
        actor,
        cmd("check", 1),
        async () => {
          throw Error("Synthetic probe denied");
        },
      ),
    );
    assert.equal((await settings.readCustomerEmailSettings(scope)).revision, 1);
    current = await settings.changeCustomerEmailSettings(
      scope,
      actor,
      cmd("check", 1),
      async (cfg) => {
        assert.equal(cfg.from, row.sender);
        assert.equal(cfg.key, "synthetic-no-network-api-key");
      },
    );
    assert.equal(current.state, "checked");
    process.env.CUSTOMER_AUTH_SECURITY_ENABLED = "false";
    await assert.rejects(
      settings.changeCustomerEmailSettings(scope, actor, cmd("activate", 2)),
    );
    process.env.CUSTOMER_AUTH_SECURITY_ENABLED = "true";
    await db("customer_email_connection").update({
      checked_at: new Date(Date.now() - 901000),
    });
    await assert.rejects(
      settings.changeCustomerEmailSettings(scope, actor, cmd("activate", 2)),
    );
    await db("customer_email_connection").update({ checked_at: new Date() });
    current = await settings.changeCustomerEmailSettings(
      scope,
      actor,
      cmd("activate", 2),
    );
    assert.equal(current.state, "active");
    const config = await runtime.runtimeCustomerEmailConfiguration(scope);
    assert.equal(config.from, row.sender);
    assert.equal(config.delivery.key, "synthetic-no-network-api-key");
    await runtime.assertRuntimeCustomerBridge(
      scope,
      env.CUSTOMER_AUTH_BRIDGE_SECRET,
    );
    await assert.rejects(
      runtime.assertRuntimeCustomerBridge(
        scope,
        "é".repeat(env.CUSTOMER_AUTH_BRIDGE_SECRET.length),
      ),
    );
    const envelope = sealMerchantMail(
      {
        email: "customer@example.test",
        kind: "verify",
        token: "synthetic-token",
        locale: "en",
        expires: Date.now() + 900000,
      },
      config,
    );
    assert.equal(openMerchantMail(envelope, config).token, "synthetic-token");
    const savedFetch = global.fetch;
    let brevoCalls = 0;
    try {
      global.fetch = async (url, options) => {
        brevoCalls++;
        assert.equal(url, "https://api.brevo.com/v3/smtp/email");
        assert.equal(
          options.headers["api-key"],
          "synthetic-no-network-api-key",
        );
        const body = JSON.parse(options.body);
        assert.equal(body.sender.email, row.sender);
        assert.equal(body.to[0].email, "customer@example.test");
        assert.ok(
          body.textContent.includes(
            "/account/verify-email#token=synthetic-token",
          ),
        );
        return new Response("{}", { status: 201 });
      };
      await customerSubscriber({ event: { data: envelope }, container: scope });
      assert.equal(brevoCalls, 1);
    } finally {
      global.fetch = savedFetch;
    }

    const activeRevision = current.revision;
    await db.destroy();
    db = knex({
      client: "pg",
      connection: {
        host: "127.0.0.1",
        port,
        user: "email_settings_test",
        password,
        database: "postgres",
      },
      pool: { min: 0, max: 6 },
    });
    assert.equal(
      (await settings.readCustomerEmailSettings(scope)).state,
      "active",
    );
    assert.equal(
      (await settings.customerEmailDelivery(scope)).key,
      "synthetic-no-network-api-key",
    );
    await settings.changeCustomerEmailSettings(
      scope,
      actor,
      cmd("disable", activeRevision),
    );
    assert.equal(
      (await db("customer_email_connection").first()).credential,
      null,
    );
    await assert.rejects(settings.customerEmailDelivery(scope));
    await assert.rejects(runtime.runtimeCustomerEmailConfiguration(scope));
    await assert.rejects(
      customerSubscriber({ event: { data: envelope }, container: scope }),
    );
    const r = activeRevision + 1;
    await settings.changeCustomerEmailSettings(
      scope,
      actor,
      save(r, {
        provider: "sendgrid",
        sender: "replacement@example.test",
        api_key: "SG.synthetic-customer-separate",
      }),
    );
    await settings.changeCustomerEmailSettings(
      scope,
      actor,
      cmd("check", r + 1),
      async () => {},
    );
    await settings.changeCustomerEmailSettings(
      scope,
      actor,
      cmd("activate", r + 2),
    );
    assert.equal(
      (await settings.customerEmailDelivery(scope)).provider,
      "sendgrid",
    );
    assert.throws(() =>
      openMerchantMail(envelope, {
        ...config,
        from: "replacement@example.test",
      }),
    );
    const sdk = require("@sendgrid/mail");
    const sdkPrototype = Object.getPrototypeOf(new sdk.MailService().client);
    const originalRequest = sdkPrototype.request;
    let sendgridCalls = 0;
    try {
      sdkPrototype.request = async function (request) {
        sendgridCalls++;
        assert.equal(this.auth, "Bearer SG.synthetic-customer-separate");
        assert.equal(request.body.from.email, "replacement@example.test");
        return [{ statusCode: 202, headers: {} }, {}];
      };
      const nextConfig = await runtime.runtimeCustomerEmailConfiguration(scope);
      const nextEnvelope = sealMerchantMail(
        {
          email: "customer@example.test",
          kind: "reset",
          token: "synthetic-reset-token",
          locale: "en",
          expires: Date.now() + 900000,
        },
        nextConfig,
      );
      await customerSubscriber({
        event: { data: nextEnvelope },
        container: scope,
      });
      assert.equal(sendgridCalls, 1);
    } finally {
      sdkPrototype.request = originalRequest;
    }
    await settings.admitEmailSettingsStepup(scope, actor);
    await assert.rejects(settings.admitEmailSettingsStepup(scope, actor));
    for (let i = 0; i < 4; i++) {
      await db("merchant_email_limit").update({
        last_at: new Date(Date.now() - 3000),
      });
      await settings.admitEmailSettingsStepup(scope, actor);
    }
    await db("merchant_email_limit").update({
      last_at: new Date(Date.now() - 3000),
    });
    await assert.rejects(settings.admitEmailSettingsStepup(scope, actor));
    assert.ok(
      !(await db("customer_email_connection_event").select()).some((e) =>
        JSON.stringify(e).includes("synthetic-no-network-api-key"),
      ),
    );
    const migration = new Migration();
    await migration.down();
    await assert.rejects(db.raw(migration.getQueries()[0]));
  } finally {
    if (db) await db.destroy();
    if (started) await pg.stop();
    await rm(dir, { recursive: true, force: true });
    for (const [k, v] of Object.entries(old)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});
