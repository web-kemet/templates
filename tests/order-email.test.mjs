import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer } from "node:http";
import EmbeddedPostgres from "embedded-postgres";
const require = createRequire(
  new URL("../apps/backend/package.json", import.meta.url),
);
const { knex } = require("@medusajs/framework/mikro-orm/knex");
const root = "./.medusa/server/src/";
const { orderEmailConfiguration, shipmentEmailConfiguration } = require(
  root + "lib/order-email/configuration.js",
);
const { dispatchShipmentEmail, shipmentMessage } = require(
  root + "lib/order-email/shipment.js",
);
const { Migration20261219140100: ShipmentMigration } = require(
  root + "modules/payment-ledger/migrations/Migration20261219140100.js",
);
const { paidOrderMessage } = require(root + "lib/order-email/message.js");
const { readOrderEmails } = require(root + "lib/order-email/read.js");
const { dispatchPaidOrderEmail } = require(
  root + "lib/order-email/dispatch.js",
);
const { checkoutOrderQuote, checkoutOrderQuoteHash } = require(
  root + "lib/checkout-persistence/order-quote.js",
);
const { Migration20261219130100: Migration } = require(
  root + "modules/payment-ledger/migrations/Migration20261219130100.js",
);
const env = {
  ORDER_EMAIL_ENABLED: "true",
  ORDER_NATIVE_EMAIL_ENABLED: "false",
  ORDER_NATIVE_EMAIL_START_AT: "2026-12-01T00:00:00.000Z",
  ORDER_REFUND_EMAIL_ENABLED: "false",
  ORDER_REFUND_EMAIL_START_AT: "2026-12-01T00:00:00.000Z",
  ORDER_SHIPMENT_EMAIL_ENABLED: "false",
  ORDER_SHIPMENT_EMAIL_START_AT: "2026-12-01T00:00:00.000Z",
  MERCHANT_MANUAL_DISPATCH_ENABLED: "true",
  MERCHANT_ORDER_OPERATIONS_ENABLED: "true",
  PAYMENT_CHECKOUT_STAGE: "isolated-staging",
  MERCHANT_TEST_CHECKOUT_ENABLED: "true",
  MERCHANT_EMAIL_PROVIDER: "brevo",
  BREVO_API_KEY: "synthetic-never-live",
  SENDGRID_API_KEY: "",
  MERCHANT_EMAIL_FROM: "sender@example.test",
  ORDER_EMAIL_STORE_NAME: "Synthetic <Store>",
  ORDER_EMAIL_START_AT: "2026-12-01T00:00:00.000Z",
};
const { GET: readEmailRoute } = require(
  root + "api/admin/order-emails/route.js",
);
test("email status rejects missing/customer/machine actors before resolving data", async () => {
  for (const auth_context of [
    undefined,
    { actor_type: "customer", actor_id: "cus_test" },
    { actor_type: "api-key", actor_id: "key_test" },
  ]) {
    const res = {
      code: 200,
      setHeader() {},
      status(code) {
        this.code = code;
        return this;
      },
      json(value) {
        this.value = value;
        return this;
      },
    };
    await readEmailRoute(
      {
        headers: {},
        auth_context,
        scope: {
          resolve() {
            throw Error("must not read");
          },
        },
      },
      res,
    );
    assert.equal(res.code, 403);
    assert.deepEqual(res.value, { code: "order_emails_unavailable" });
  }
});
function source(id = "1", locale = "en") {
  const cart = {
    id: "cart_" + id,
    currency_code: "usd",
    region_id: null,
    customer_id: null,
    sales_channel_id: null,
    email: "buyer@example.test",
    locale,
    total: "10.01",
    subtotal: "10.01",
    tax_total: "0",
    discount_total: "0",
    shipping_total: "0",
    shipping_address: null,
    billing_address: null,
    items: [
      {
        id: "item_" + id,
        title: "Synthetic",
        quantity: 1,
        unit_price: "10.01",
        tax_lines: [],
        adjustments: [],
      },
    ],
    shipping_methods: [],
    credit_lines: [],
  };
  return {
    cart_id: cart.id,
    quote: checkoutOrderQuote(cart),
    quote_hash: checkoutOrderQuoteHash(cart),
    email: cart.email,
    currency_code: "usd",
    display_id: "100" + id,
    order_id: "order_" + id,
  };
}
test("order-email flag fails closed and never authorizes production", () => {
  assert.equal(orderEmailConfiguration({}), null);
  for (const patch of [
    { ORDER_EMAIL_ENABLED: "yes" },
    { PAYMENT_CHECKOUT_STAGE: "production" },
    { MERCHANT_TEST_CHECKOUT_ENABLED: "false" },
    { ORDER_EMAIL_START_AT: "" },
    { ORDER_EMAIL_START_AT: "2026-02-30T00:00:00.000Z" },
    { BREVO_API_KEY: "x\r\ny" },
    { MERCHANT_EMAIL_FROM: "x\ny@example.test" },
    { ORDER_EMAIL_STORE_NAME: "" },
  ])
    assert.throws(() => orderEmailConfiguration({ ...env, ...patch }));
  assert.equal(orderEmailConfiguration(env).from, env.MERCHANT_EMAIL_FROM);
});
test("shipment gate and bilingual content cannot imply carrier tracking or delivery", () => {
  assert.equal(shipmentEmailConfiguration({}), null);
  for (const patch of [
    { ORDER_SHIPMENT_EMAIL_ENABLED: "bad" },
    { ORDER_SHIPMENT_EMAIL_ENABLED: "true", ORDER_EMAIL_ENABLED: "false" },
    {
      ORDER_SHIPMENT_EMAIL_ENABLED: "true",
      MERCHANT_MANUAL_DISPATCH_ENABLED: "false",
    },
    { ORDER_SHIPMENT_EMAIL_ENABLED: "true", ORDER_SHIPMENT_EMAIL_START_AT: "" },
  ])
    assert.throws(() => shipmentEmailConfiguration({ ...env, ...patch }));
  for (const locale of ["en", "ar"]) {
    const rendered = shipmentMessage(
      { ...source("1", locale), shipped_at: "2026-12-03T12:30:00.000Z" },
      "Store <safe>",
    );
    assert.ok(rendered.message.htmlContent.includes("Store &lt;safe&gt;"));
    assert.ok(
      rendered.message.textContent.includes("2026-12-03T12:30:00.000Z"),
    );
  }
  assert.throws(() =>
    shipmentMessage({ ...source(), shipped_at: "not-a-date" }, "Store"),
  );
});
test("receipt is bilingual, escaped, exact-amount, purpose-limited and snapshot-bound", () => {
  for (const locale of ["ar-SA", "en"]) {
    const row = source("1", locale),
      payload = paidOrderMessage(row, env.ORDER_EMAIL_STORE_NAME);
    assert.equal(payload.to, "buyer@example.test");
    assert.ok(payload.message.textContent.includes("10.01 USD"));
    assert.ok(payload.message.htmlContent.includes("Synthetic &lt;Store&gt;"));
    assert.ok(
      payload.message.htmlContent.includes(
        `dir="${locale === "en" ? "ltr" : "rtl"}"`,
      ),
    );
  }
  for (const patch of [
    { quote_hash: "tampered" },
    { email: "other@example.test" },
    { currency_code: "sar" },
    { order_id: "not-order" },
  ])
    assert.throws(() => paidOrderMessage({ ...source(), ...patch }, "Store"));
});
test(
  "PostgreSQL dispatch commit precedes real synthetic HTTP; duplicates, unknowns and acknowledgement loss never resend",
  { timeout: 90000 },
  async () => {
    await mkdir(".local", { recursive: true });
    const dir = await mkdtemp(resolve(".local/order-email-"));
    const probe = createServer();
    await new Promise((ok) => probe.listen(0, "127.0.0.1", ok));
    const port = probe.address().port;
    await new Promise((ok) => probe.close(ok));
    const pg = new EmbeddedPostgres({
      databaseDir: resolve(dir, "data"),
      user: "mail_test",
      password: "synthetic_only",
      port,
      persistent: false,
      initdbFlags: ["--locale=C", "--lc-messages=C", "--encoding=UTF8"],
      postgresFlags: ["-h", "127.0.0.1"],
      onLog() {},
      onError() {},
    });
    const old = Object.fromEntries(
      Object.keys(env).map((k) => [k, process.env[k]]),
    );
    Object.assign(process.env, env);
    const originalFetch = globalThis.fetch;
    let db,
      started = false,
      server;
    let count = 0,
      status = 201;
    const payloads = [];
    try {
      await pg.initialise();
      await pg.start();
      started = true;
      db = knex({
        client: "pg",
        connection: {
          host: "127.0.0.1",
          port,
          user: "mail_test",
          password: "synthetic_only",
          database: "postgres",
        },
        pool: { min: 0, max: 5 },
      });
      // Minimal upstream table contracts; full native payment/schema acceptance is NOT claimed here.
      await db.raw(`create table gateway_order_admission(id text primary key,cart_id text,quote jsonb,quote_hash text);
   create table "order"(id text primary key,email text,currency_code text,display_id integer,status text default 'pending',no_notification boolean default false,deleted_at timestamptz);
   create table gateway_admission_accounting(admission_id text primary key,order_id text unique,completed_at timestamptz default now());
   create table gateway_admission_paid_event(admission_id text primary key,type text);
   create table merchant_order_refund(order_id text);
   create table merchant_order_dispatch(id text primary key,order_id text unique,created_at timestamptz,effect jsonb);
   create table fulfillment(id text primary key,shipped_at timestamptz,canceled_at timestamptz,deleted_at timestamptz);
   create table order_fulfillment(id text primary key,order_id text,fulfillment_id text,deleted_at timestamptz);`);
      const migration = new Migration();
      await migration.up();
      for (const sql of migration.getQueries()) await db.raw(sql);
      const shipmentMigration = new ShipmentMigration();
      await shipmentMigration.up();
      for (const sql of shipmentMigration.getQueries()) await db.raw(sql);
      const nativeKeys = [];

      const BrevoProvider = require(
        root + "modules/brevo-notifications/service.js",
      ).default;
      const provider = new BrevoProvider(
        {},
        { apiKey: env.BREVO_API_KEY, from: env.MERCHANT_EMAIL_FROM },
      );
      const scope = {
        resolve(name) {
          return name === "notification"
            ? {
                async createNotifications(n) {
                  nativeKeys.push(n.idempotency_key);
                  await provider.send(n);
                  return { ...n, status: "success", provider_id: "brevo" };
                },
              }
            : db;
        },
      };
      const seed = async (id, options = {}) => {
        const row = source(id, options.locale || "en");
        await db("order").insert({
          id: row.order_id,
          email: row.email,
          no_notification: !!options.internalNativeSuppression,
          currency_code: row.currency_code,
          display_id: /^\d+$/.test(row.display_id)
            ? Number(row.display_id)
            : 900,
          ...(options.canceled ? { status: "canceled" } : {}),
        });
        await db("gateway_order_admission").insert({
          id: "goa_" + id,
          cart_id: row.cart_id,
          quote: JSON.stringify(row.quote),
          quote_hash: options.corrupt ? "bad" : row.quote_hash,
        });
        if (!options.unpaid)
          await db("gateway_admission_accounting").insert({
            admission_id: "goa_" + id,
            order_id: row.order_id,
            ...(options.old ? { completed_at: "2026-01-01T00:00:00Z" } : {}),
          });
        if (!options.noEvent && !options.unpaid)
          await db("gateway_admission_paid_event").insert({
            admission_id: "goa_" + id,
            type: "gateway.order.paid.v1",
          });
        if (options.refund)
          await db("merchant_order_refund").insert({ order_id: row.order_id });
      };
      server = createServer(async (req, res) => {
        try {
          let body = "";
          for await (const chunk of req) body += chunk;
          const payload = JSON.parse(body);
          payloads.push(payload);
          count++;
          assert.equal(req.headers["api-key"], env.BREVO_API_KEY);
          assert.deepEqual(payload.to, [{ email: "buyer@example.test" }]);
          // Inspect through another connection: journal must already be committed before HTTP.
          assert.ok(
            await db("merchant_order_email")
              .where({ state: "unknown" })
              .first(),
          );
          res.writeHead(status, { "content-type": "application/json" }).end(
            JSON.stringify({
              messageId: "synthetic",
              sensitive: "must-not-be-logged",
            }),
          );
        } catch (error) {
          res.writeHead(500).end();
        }
      });
      await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
      const transport = async (url, options) => {
        assert.equal(url, "https://api.brevo.com/v3/smtp/email");
        assert.equal(options.redirect, "error");
        assert.ok(options.signal);
        return originalFetch(
          `http://127.0.0.1:${server.address().port}`,
          options,
        );
      };
      globalThis.fetch = transport;
      await seed("unpaid", { unpaid: true });
      await seed("noevent", { noEvent: true });
      await seed("old", { old: true });
      await seed("canceled", { canceled: true });
      await seed("refund", { refund: true });
      assert.equal((await dispatchPaidOrderEmail(scope)).state, "idle");
      assert.equal(count, 0);
      await assert.rejects(
        db("merchant_order_email").insert({
          order_id: "order_noevent",
          state: "review",
        }),
      );
      await assert.rejects(
        db("merchant_order_email").insert({
          order_id: "order_old",
          state: "accepted",
          accepted_at: new Date(),
          message_hash: "a".repeat(64),
        }),
      );
      process.env.ORDER_EMAIL_ENABLED = "false";
      assert.equal(
        (
          await dispatchPaidOrderEmail(
            {
              resolve() {
                throw Error("disabled must not resolve");
              },
            },
            transport,
          )
        ).state,
        "disabled",
      );
      process.env.ORDER_EMAIL_ENABLED = "true";
      // Admission materialization suppresses default native notices, not the explicit guarded consumer.
      await seed("1", { internalNativeSuppression: true });
      const race = await Promise.all([
        dispatchPaidOrderEmail(scope),
        dispatchPaidOrderEmail(scope),
      ]);
      assert.equal(race.filter((x) => x.state === "accepted").length, 1);
      assert.equal(count, 1);
      assert.equal((await dispatchPaidOrderEmail(scope)).state, "idle");
      await seed("2", { locale: "ar" });
      globalThis.fetch = async (...args) => {
        await transport(...args);
        throw Error("synthetic lost response with secret");
      };
      assert.equal((await dispatchPaidOrderEmail(scope)).state, "unknown");
      globalThis.fetch = transport;
      assert.equal(count, 2);
      await dispatchPaidOrderEmail(scope);
      assert.equal(count, 2);
      await seed("3");
      status = 429;
      assert.equal((await dispatchPaidOrderEmail(scope)).state, "unknown");
      assert.equal(count, 3);
      status = 201;
      await seed("4");
      await db.raw(
        `create function fail_mail_ack() returns trigger language plpgsql as $$ begin if NEW.order_id='order_4' then raise exception 'Synthetic local acknowledgement lost';end if;return NEW;end $$;create trigger fail_mail_ack before update on merchant_order_email for each row execute function fail_mail_ack();`,
      );
      assert.equal((await dispatchPaidOrderEmail(scope)).state, "unknown");
      assert.equal(count, 4);
      await db.raw(
        "drop trigger fail_mail_ack on merchant_order_email;drop function fail_mail_ack();",
      );
      await dispatchPaidOrderEmail(scope);
      assert.equal(count, 4);
      await seed("5", { corrupt: true });
      assert.equal((await dispatchPaidOrderEmail(scope)).state, "review");
      assert.equal(count, 4);
      assert.ok(payloads[1].htmlContent.includes('dir="rtl"'));
      await assert.rejects(
        db("merchant_order_email").where({ order_id: "order_1" }).del(),
      );
      await assert.rejects(
        db("merchant_order_email")
          .where({ order_id: "order_1" })
          .update({ state: "unknown", accepted_at: null }),
      );
      await assert.rejects(db.raw("truncate merchant_order_email"));
      process.env.MERCHANT_EMAIL_PROVIDER = "sendgrid";
      process.env.SENDGRID_API_KEY = "SG.synthetic";
      await dispatchPaidOrderEmail(scope);
      assert.equal(
        count,
        4,
        "provider switch must not retry unknown or accepted dispatches",
      );
      process.env.MERCHANT_EMAIL_PROVIDER = "brevo";
      const view = await readOrderEmails(scope);
      assert.equal(view.enabled, true);
      assert.equal(view.deliveries.length, 5);
      assert.deepEqual(Object.keys(view.deliveries[0]).sort(), [
        "accepted_at",
        "created_at",
        "kind",
        "order_id",
        "state",
      ]);
      assert.equal(
        (
          await dispatchShipmentEmail({
            resolve() {
              throw Error("shipment disabled must not resolve");
            },
          })
        ).state,
        "disabled",
      );
      process.env.ORDER_SHIPMENT_EMAIL_ENABLED = "true";
      const seedShipment = async (id, options = {}) => {
        await db("fulfillment").insert({
          id: "ful_" + id,
          shipped_at: options.notShipped ? null : "2026-12-03T12:30:00.000Z",
        });
        await db("order_fulfillment").insert({
          id: "link_" + id,
          order_id: "order_" + id,
          fulfillment_id: "ful_" + id,
        });
        await db.raw(
          `insert into merchant_order_dispatch(id,order_id,created_at,effect) select ?,?,?::timestamptz,jsonb_build_object('fulfillment',to_jsonb(f),'link',to_jsonb(l)) from fulfillment f join order_fulfillment l on l.fulfillment_id=f.id where f.id=?`,
          [
            "dispatch_" + id,
            "order_" + id,
            options.old ? "2020-01-01T00:00:00Z" : "2026-12-03T12:30:00Z",
            "ful_" + id,
          ],
        );
      };
      assert.equal((await dispatchShipmentEmail(scope)).state, "idle");
      await seedShipment("noevent");
      await seedShipment("refund");
      await seedShipment("canceled");
      await seedShipment("old", { old: true });
      assert.equal((await dispatchShipmentEmail(scope)).state, "idle");
      assert.equal(count, 4);
      await seedShipment("1");
      const shipRace = await Promise.all([
        dispatchShipmentEmail(scope),
        dispatchShipmentEmail(scope),
      ]);
      assert.equal(shipRace.filter((r) => r.state === "accepted").length, 1);
      assert.equal(count, 5);
      assert.ok(nativeKeys.includes("paid-receipt-v1:order_1"));
      assert.ok(nativeKeys.includes("shipment-receipt-v1:order_1"));
      await dispatchShipmentEmail(scope);
      assert.equal(count, 5);
      await seedShipment("2");
      globalThis.fetch = async (...args) => {
        await transport(...args);
        throw Error("shipment lost response");
      };
      assert.equal((await dispatchShipmentEmail(scope)).state, "unknown");
      assert.equal(count, 6);
      globalThis.fetch = transport;
      await dispatchShipmentEmail(scope);
      assert.equal(count, 6);
      await seedShipment("3", { notShipped: true });
      assert.equal((await dispatchShipmentEmail(scope)).state, "idle");
      await seedShipment("4");
      await db("fulfillment")
        .where({ id: "ful_4" })
        .update({ shipped_at: "2026-12-04T00:00:00Z" });
      assert.equal((await dispatchShipmentEmail(scope)).state, "idle");
      await seedShipment("5");
      assert.equal((await dispatchShipmentEmail(scope)).state, "review");
      assert.equal(count, 6);
      await seed("6");
      await seedShipment("6");
      await db.raw(
        `create function fail_shipment_ack() returns trigger language plpgsql as $$ begin raise exception 'synthetic shipment acknowledgement lost';end $$;create trigger fail_shipment_ack before update on merchant_shipment_email for each row execute function fail_shipment_ack();`,
      );
      assert.equal((await dispatchShipmentEmail(scope)).state, "unknown");
      assert.equal(count, 7);
      await db.raw(
        "drop trigger fail_shipment_ack on merchant_shipment_email;drop function fail_shipment_ack();",
      );
      await dispatchShipmentEmail(scope);
      assert.equal(count, 7);
      await assert.rejects(
        db("merchant_shipment_email").where({ order_id: "order_1" }).del(),
      );
      await assert.rejects(
        db("merchant_shipment_email")
          .where({ order_id: "order_1" })
          .update({ state: "unknown", accepted_at: null }),
      );
      await assert.rejects(db.raw("truncate merchant_shipment_email"));
      const shipDown = new ShipmentMigration();
      await shipDown.down();
      for (const sql of shipDown.getQueries())
        await assert.rejects(db.raw(sql));
      const combined = await readOrderEmails(scope);
      assert.equal(combined.shipment_enabled, true);
      assert.equal(
        combined.deliveries.filter((d) => d.kind === "shipped-v1").length,
        4,
      );
      assert.equal(
        combined.deliveries.filter((d) => d.kind === "paid-v1").length,
        5,
      );
      await db.raw(
        `create table merchant_native_order_email (order_id text,kind text,state text,created_at timestamptz,accepted_at timestamptz,source_hash text); create table merchant_refund_email (like merchant_native_order_email)`,
      );
      process.env.ORDER_NATIVE_EMAIL_ENABLED = "true";
      process.env.ORDER_NATIVE_EMAIL_START_AT = "2026-12-01T00:00:00.000Z";
      process.env.ORDER_REFUND_EMAIL_ENABLED = "true";
      process.env.ORDER_REFUND_EMAIL_START_AT = "2026-12-01T00:00:00.000Z";
      for (const [table, kind] of [
        ["merchant_native_order_email", "native-paid-v1"],
        ["merchant_refund_email", "refund-result-v1"],
      ])
        await db(table).insert(
          Array.from({ length: 25 }, (_, i) => ({
            order_id: `order_status${String(i).padStart(2, "0")}`,
            kind,
            state: "unknown",
            created_at: "2090-01-01T00:00:00Z",
            source_hash: "private-must-not-leak",
          })),
        );
      const allKinds = await readOrderEmails(scope);
      assert.equal(allKinds.native_enabled, true);
      assert.equal(allKinds.refund_enabled, true);
      assert.equal(allKinds.deliveries.length, 20);
      assert.ok(allKinds.deliveries.some((d) => d.kind === "native-paid-v1"));
      assert.ok(allKinds.deliveries.some((d) => d.kind === "refund-result-v1"));
      assert.ok(
        allKinds.deliveries.every(
          (d) =>
            Object.keys(d).sort().join(",") ===
            "accepted_at,created_at,kind,order_id,state",
        ),
      );
      assert.deepEqual(
        allKinds.deliveries,
        (await readOrderEmails(scope)).deliveries,
      );
      process.env.ORDER_NATIVE_EMAIL_ENABLED = "false";
      process.env.ORDER_REFUND_EMAIL_ENABLED = "false";
      process.env.ORDER_SHIPMENT_EMAIL_ENABLED = "false";
      process.env.ORDER_EMAIL_ENABLED = "false";
      assert.deepEqual(
        await readOrderEmails({
          resolve() {
            throw Error("must not read when disabled");
          },
        }),
        { enabled: false, deliveries: [] },
      );
      const down = new Migration();
      await down.down();
      for (const sql of down.getQueries()) await assert.rejects(db.raw(sql));
      assert.equal(
        (await db("merchant_order_email").where({ state: "unknown" })).length,
        3,
      );
    } finally {
      globalThis.fetch = originalFetch;
      if (server) await new Promise((ok) => server.close(ok));
      if (db) await db.destroy();
      if (started) await pg.stop();
      await rm(dir, { recursive: true, force: true });
      for (const [k, v] of Object.entries(old)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  },
);
