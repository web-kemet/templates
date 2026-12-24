import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer } from "node:net";
import { randomBytes } from "node:crypto";
import EmbeddedPostgres from "embedded-postgres";
const require = createRequire(
  new URL("../apps/backend/package.json", import.meta.url),
);
const base = "./.medusa/server/src/";
const policy = require(base + "lib/email-monitoring/policy.js");
const service = require(base + "lib/email-monitoring/service.js");
const route = require(base + "api/integrations/brevo/events/route.js");
const adminRoute = require(base + "api/admin/email-monitoring/route.js");
const { sendConfidentialNotification, sendOrderNotification } = require(
  base + "lib/send-rendered-email.js",
);
const { Migration20261224000100: Migration } = require(
  base + "modules/merchant-security/migrations/Migration20261224000100.js",
);
const { knex } = require("@medusajs/framework/mikro-orm/knex");
const token = randomBytes(32).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const event = (
  kind = "hard_bounce",
  email = "person@example.test",
  ts = now,
) => ({
  event: kind,
  email,
  "message-id": "<synthetic-message@example.test>",
  ts_event: ts,
});
const response = () => ({
  statusCode: 200,
  body: undefined,
  setHeader() {},
  status(n) {
    this.statusCode = n;
    return this;
  },
  json(b) {
    this.body = b;
    return this;
  },
  send() {
    return this;
  },
});
test("strict configuration, bearer authentication and bounded provider schema", () => {
  assert.equal(policy.monitoringConfiguration({}), null);
  for (const patch of [
    { BREVO_EVENT_MONITORING_ENABLED: "yes" },
    { BREVO_EVENT_WEBHOOK_TOKEN: "short" },
    { MERCHANT_EMAIL_PROVIDER: "sendgrid" },
  ])
    assert.throws(() =>
      policy.monitoringConfiguration({
        BREVO_EVENT_MONITORING_ENABLED: "true",
        BREVO_EVENT_WEBHOOK_TOKEN: token,
        MERCHANT_EMAIL_PROVIDER: "brevo",
        ...patch,
      }),
    );
  assert.equal(policy.authenticEvent(`Bearer ${token}`, token), true);
  for (const h of [undefined, token, `Bearer ${token}x`, [token]])
    assert.equal(policy.authenticEvent(h, token), false);
  for (const value of [
    [],
    Array(51).fill(event()),
    event("opened"),
    { ...event(), email: "not-email" },
    { ...event(), ts_event: now + 9999 },
    { ...event(), "message-id": "bad\nvalue" },
  ])
    assert.throws(() => policy.parseEvents(value));
  assert.equal(
    policy.parseEvents(event())[0].id,
    policy.parseEvents({ ...event(), subject: "ignored secret" })[0].id,
  );
});
test("native PostgreSQL migration, webhook replay/concurrency, sticky suppression, privacy, send gates and retention", async () => {
  const dir = await mkdtemp(resolve(".local/email-monitoring-"));
  const listener = createServer();
  await new Promise((ok) => listener.listen(0, "127.0.0.1", ok));
  const port = listener.address().port;
  await new Promise((ok) => listener.close(ok));
  const password = randomBytes(24).toString("hex");
  const pg = new EmbeddedPostgres({
    databaseDir: resolve(dir, "data"),
    user: "email_test",
    password,
    port,
    persistent: false,
    initdbFlags: ["--locale=C", "--lc-messages=C", "--encoding=UTF8"],
    postgresFlags: ["-h", "127.0.0.1"],
    onLog() {},
    onError() {},
  });
  const env = {
    BREVO_EVENT_MONITORING_ENABLED: "true",
    BREVO_EVENT_WEBHOOK_TOKEN: token,
    MERCHANT_EMAIL_PROVIDER: "brevo",
    BREVO_API_KEY: "synthetic-only",
    MERCHANT_EMAIL_FROM: "sender@example.test",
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
        user: "email_test",
        password,
        database: "postgres",
      },
      pool: { min: 0, max: 5 },
    });
    const migration = new Migration();
    await migration.up();
    for (const sql of migration.getQueries()) await db.raw(sql);
    let notificationCalls = 0;
    const scope = {
      resolve(key) {
        if (key === "__pg_connection__") return db;
        if (key === "notification")
          return {
            async createNotifications() {
              notificationCalls++;
              return { status: "success", provider_id: "brevo" };
            },
          };
        throw Error("Unexpected service " + key);
      },
    };
    const post = async (body, authorization = `Bearer ${token}`) => {
      const res = response();
      await route.POST({ scope, headers: { authorization }, body }, res);
      return res;
    };
    assert.equal((await post(event(), "wrong")).statusCode, 401);
    assert.equal((await post([event(), event("unsupported")])).statusCode, 400);
    assert.equal((await db("email_delivery_event")).length, 0);
    await Promise.all(
      Array.from({ length: 8 }, async () =>
        assert.equal((await post(event())).statusCode, 204),
      ),
    );
    assert.equal((await db("email_delivery_event")).length, 1);
    assert.equal((await db("email_recipient_suppression")).length, 1);
    await post(event("delivered"));
    await post(event("soft_bounce", "temporary@example.test"));
    await service.assertRecipientAllowed(scope, "temporary@example.test");
    await assert.rejects(
      service.assertRecipientAllowed(scope, " PERSON@example.test "),
    );
    await assert.rejects(
      service.assertRecipientAllowed(undefined, "clear@example.test"),
    );
    await post(event("spam", "person@example.test", now + 1));
    await post(event("hard_bounce", "person@example.test", now - 100));
    assert.equal(
      (await db("email_recipient_suppression").first()).kind,
      "spam",
    );
    for (const kind of ["blocked", "unsubscribed", "invalid_email"]) {
      const email = kind + "@example.test";
      await post(event(kind, email));
      await assert.rejects(service.assertRecipientAllowed(scope, email));
    }
    const report = await service.readMonitoring(scope);
    assert.equal(report.suppressed_count, 4);
    assert.equal(JSON.stringify(report).includes("person@example.test"), false);
    assert.equal(JSON.stringify(report).includes("synthetic-message"), false);
    let res = response();
    await adminRoute.GET({ scope }, res);
    assert.equal(res.statusCode, 403);
    res = response();
    await adminRoute.GET(
      { scope, auth_context: { actor_type: "user", actor_id: "user_test" } },
      res,
    );
    assert.equal(res.body.suppressed_count, 4);
    const message = {
      subject: "Private",
      textContent: "secret-token",
      htmlContent: "secret-token",
    };
    let httpCalls = 0;
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => {
      httpCalls++;
      return new Response(null, { status: 201 });
    };
    try {
      await assert.rejects(
        sendConfidentialNotification("person@example.test", message, scope),
      );
      await assert.rejects(
        sendOrderNotification(
          scope,
          "person@example.test",
          message,
          "order_test",
          { provider: "brevo", from: "sender@example.test" },
        ),
      );
      assert.equal(httpCalls, 0);
      assert.equal(notificationCalls, 0);
      await sendConfidentialNotification("clear@example.test", message, scope);
      assert.equal(httpCalls, 1);
      await sendOrderNotification(
        scope,
        "clear@example.test",
        message,
        "order_test",
        { provider: "brevo", from: "sender@example.test" },
      );
      assert.equal(notificationCalls, 1);
      await db.schema.renameTable(
        "email_recipient_suppression",
        "unavailable_suppression",
      );
      await assert.rejects(
        sendConfidentialNotification("clear@example.test", message, scope),
      );
      assert.equal(httpCalls, 1);
      await db.schema.renameTable(
        "unavailable_suppression",
        "email_recipient_suppression",
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
    // Exercise the actual lifecycle dispatcher with minimal native SQL contracts.
    await db.raw(`create table fulfillment(id text,shipped_at timestamptz,delivered_at timestamptz,deleted_at timestamptz,canceled_at timestamptz);
    create table order_fulfillment(fulfillment_id text,order_id text,deleted_at timestamptz);
    create table merchant_return_event(id text,order_id text,action text,created_at timestamptz);
    create table customer_return_request(id text,order_id text,created_at timestamptz);
    create table refund(id text,payment_id text,raw_amount jsonb,amount numeric,created_at timestamptz,status text,deleted_at timestamptz);
    create table payment(id text,payment_collection_id text,deleted_at timestamptz);
    create table order_payment_collection(order_id text,payment_collection_id text,deleted_at timestamptz);
    create table "order"(id text,display_id integer,email text,locale text,currency_code text,deleted_at timestamptz,is_draft_order boolean,no_notification boolean);
    create table customer_lifecycle_notice(id text primary key,order_id text,kind text,provider text,state text,created_at timestamptz default now(),accepted_at timestamptz);`);
    await db("order").insert({
      id: "order_suppressed",
      display_id: 1,
      email: "person@example.test",
      locale: "en",
      currency_code: "usd",
      is_draft_order: false,
      no_notification: false,
    });
    await db("customer_return_request").insert({
      id: "return_test",
      order_id: "order_suppressed",
      created_at: new Date(Date.now() - 10000),
    });
    const lifecycleEnv = {
      CUSTOMER_LIFECYCLE_EMAIL_ENABLED: "true",
      CUSTOMER_LIFECYCLE_EMAIL_START_AT: "2020-01-01T00:00:00.000Z",
      ORDER_EMAIL_STORE_NAME: "Test store",
    };
    const savedLifecycle = Object.fromEntries(
      Object.keys(lifecycleEnv).map((k) => [k, process.env[k]]),
    );
    Object.assign(process.env, lifecycleEnv);
    try {
      const { dispatchLifecycleEmail } = require(
        base + "lib/customer-lifecycle-email.js",
      );
      assert.equal((await dispatchLifecycleEmail(scope)).state, "unknown");
      assert.equal(notificationCalls, 1);
      assert.equal(
        (await db("customer_lifecycle_notice").first()).state,
        "unknown",
      );
      assert.equal((await dispatchLifecycleEmail(scope)).state, "idle");
      assert.equal(notificationCalls, 1);
    } finally {
      for (const [key, value] of Object.entries(savedLifecycle)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
    // Entire batch rolls back if persistence fails, rather than acknowledging lost events.
    await db.raw(
      "alter table email_delivery_event add constraint reject_error check(kind <> 'error')",
    );
    assert.equal(
      (
        await post([
          event("hard_bounce", "rollback@example.test"),
          event("error"),
        ])
      ).statusCode,
      503,
    );
    assert.equal(
      await db("email_recipient_suppression")
        .where({ email: "rollback@example.test" })
        .first(),
      undefined,
    );
    await db("email_delivery_event").update({
      received_at: new Date(Date.now() - 91 * 86400000),
    });
    await require(base + "jobs/email-monitoring-retention.js").default(scope);
    assert.equal((await db("email_delivery_event")).length, 0);
    assert.equal((await db("email_recipient_suppression")).length, 4);
    const down = new Migration();
    await down.down();
    await assert.rejects(db.raw(down.getQueries()[0]));
  } finally {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await db?.destroy();
    if (started) await pg.stop();
    await rm(dir, { recursive: true, force: true });
  }
});
test("EN/AR/TR merchant monitor renders records, disabled and failure states", async () => {
  const dashboard = createRequire(
    new URL("../apps/dashboard/package.json", import.meta.url),
  );
  const ts = require("typescript");
  const source = await readFile(
    new URL(
      "../apps/dashboard/components/email-delivery-monitor.tsx",
      import.meta.url,
    ),
    "utf8",
  );
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const { renderToStaticMarkup } = dashboard("react-dom/server");
  let data = {
    enabled: true,
    suppressed_count: 1,
    events: [
      {
        id: "one",
        email: "p…@example.test",
        kind: "hard_bounce",
        occurred_at: new Date().toISOString(),
      },
    ],
    suppressions: [],
  };
  let fail = false;
  const module = { exports: {} };
  const localRequire = (id) =>
    id === "../lib/medusa-admin"
      ? {
          async admin(path) {
            assert.equal(path, "/email-monitoring");
            if (fail) throw Error();
            return data;
          },
        }
      : dashboard(id);
  new Function("require", "module", "exports", compiled)(
    localRequire,
    module,
    module.exports,
  );
  for (const locale of ["en", "ar", "tr"]) {
    const html = renderToStaticMarkup(
      await module.exports.EmailDeliveryMonitor({ locale }),
    );
    assert.match(html, /p…@example.test/);
    assert.match(html, /UTC/);
    assert.doesNotMatch(html, /undefined/);
    data = { ...data, enabled: false };
    const disabled = renderToStaticMarkup(
      await module.exports.EmailDeliveryMonitor({ locale }),
    );
    assert.doesNotMatch(disabled, /p…@example.test/);
    fail = true;
    const unavailable = renderToStaticMarkup(
      await module.exports.EmailDeliveryMonitor({ locale }),
    );
    assert.match(unavailable, /role="status"/);
    fail = false;
    data = { ...data, enabled: true };
  }
});
