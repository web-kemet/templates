import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer } from "node:net";
import EmbeddedPostgres from "embedded-postgres";
const require = createRequire(
  new URL("../apps/backend/package.json", import.meta.url),
);
const { knex } = require("@medusajs/framework/mikro-orm/knex");
const base = "./.medusa/server/src/";
const { Migration20261219150100: Migration } = require(
  base + "modules/payment-ledger/migrations/Migration20261219150100.js",
);
const { nativeEmailConfiguration } = require(
  base + "lib/order-email/configuration.js",
);
const { dispatchNativePaidEmail } = require(base + "lib/order-email/native.js");
const env = {
  MERCHANT_EMAIL_PROVIDER: "brevo",
  BREVO_API_KEY: "synthetic-never-live",
  MERCHANT_EMAIL_FROM: "sender@example.test",
  ORDER_EMAIL_ENABLED: "true",
  ORDER_NATIVE_EMAIL_ENABLED: "true",
  ORDER_NATIVE_EMAIL_START_AT: "2026-12-01T00:00:00.000Z",
  ORDER_EMAIL_START_AT: "2026-12-01T00:00:00.000Z",
  ORDER_EMAIL_STORE_NAME: "Synthetic <Store>",
  MERCHANT_TEST_CHECKOUT_ENABLED: "true",
  PAYMENT_CHECKOUT_STAGE: "isolated-staging",
};
test("normal native receipts require explicit staged opt-in and their own cutoff", async () => {
  assert.equal(nativeEmailConfiguration({}), null);
  for (const patch of [
    { ORDER_NATIVE_EMAIL_ENABLED: "yes" },
    { ORDER_EMAIL_ENABLED: "false" },
    { PAYMENT_CHECKOUT_STAGE: "production" },
    { ORDER_NATIVE_EMAIL_START_AT: "" },
    { ORDER_NATIVE_EMAIL_START_AT: "2026-02-30T00:00:00.000Z" },
  ])
    assert.throws(() => nativeEmailConfiguration({ ...env, ...patch }));
  const old = process.env.ORDER_NATIVE_EMAIL_ENABLED;
  process.env.ORDER_NATIVE_EMAIL_ENABLED = "false";
  try {
    assert.equal(
      (
        await dispatchNativePaidEmail({
          resolve() {
            assert.fail("disabled must not access services");
          },
        })
      ).state,
      "disabled",
    );
  } finally {
    if (old === undefined) delete process.env.ORDER_NATIVE_EMAIL_ENABLED;
    else process.env.ORDER_NATIVE_EMAIL_ENABLED = old;
  }
});
test(
  "actual native-source SQL: full accounting only, durable single dispatch and no resend on uncertainty",
  { timeout: 90000 },
  async () => {
    await mkdir(".local", { recursive: true });
    const dir = await mkdtemp(resolve(".local/native-email-"));
    const probe = createServer();
    await new Promise((ok) => probe.listen(0, "127.0.0.1", ok));
    const port = probe.address().port;
    await new Promise((ok) => probe.close(ok));
    const pg = new EmbeddedPostgres({
      databaseDir: resolve(dir, "data"),
      user: "native_mail_test",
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
          user: "native_mail_test",
          password: "synthetic_only",
          database: "postgres",
        },
        pool: { min: 0, max: 5 },
      });
      // Minimal upstream contracts for the actual source SQL. Full Medusa schema/workflow acceptance is separate.
      await db.raw(`create table "order"(id text primary key,display_id bigint,email text,locale text,currency_code text,status text default 'pending',no_notification boolean default false,version integer default 1,deleted_at timestamptz,canceled_at timestamptz);
   create table payment(id text primary key,payment_collection_id text,payment_session_id text,provider_id text,amount numeric,raw_amount jsonb,currency_code text,captured_at timestamptz,canceled_at timestamptz,deleted_at timestamptz);
   create table payment_collection(id text primary key,currency_code text,amount numeric,captured_amount numeric,authorized_amount numeric,refunded_amount numeric default 0,status text,deleted_at timestamptz);
   create table capture(id text primary key,payment_id text,amount numeric,raw_amount jsonb,deleted_at timestamptz);
   create table refund(id text primary key,payment_id text,deleted_at timestamptz);
   create table payment_session(id text primary key,payment_collection_id text,status text,currency_code text,amount numeric,deleted_at timestamptz);
   create table order_payment_collection(id text primary key,order_id text,payment_collection_id text,deleted_at timestamptz);
   create table order_cart(id text primary key,order_id text,cart_id text,deleted_at timestamptz);
   create table cart(id text primary key,currency_code text,completed_at timestamptz,deleted_at timestamptz);
   create table cart_payment_collection(id text primary key,cart_id text,payment_collection_id text,deleted_at timestamptz);
   create table order_summary(id text primary key,order_id text,version integer,totals jsonb,deleted_at timestamptz);
   create table order_transaction(id text primary key,order_id text,version integer,reference text,reference_id text,amount numeric,currency_code text,deleted_at timestamptz);
   create table order_credit_line(id text primary key,order_id text);
   create table order_item(id text primary key,order_id text,deleted_at timestamptz,return_requested_quantity numeric default 0,return_received_quantity numeric default 0,return_dismissed_quantity numeric default 0,written_off_quantity numeric default 0);
   create table gateway_admission_order(order_id text);create table gateway_admission_accounting(order_id text);create table merchant_order_email(order_id text);create table merchant_order_refund(order_id text);`);
      const migration = new Migration();
      await migration.up();
      for (const sql of migration.getQueries()) await db.raw(sql);
      const seed = async (id, options = {}) => {
        const raw = { value: "22.01", precision: 20 };
        await db("order").insert({
          id: "order_" + id,
          display_id: 100 + Number(id),
          email: options.email || "buyer@example.test",
          locale: options.locale || "en",
          currency_code: "usd",
        });
        await db("payment_collection").insert({
          id: "pc_" + id,
          currency_code: "usd",
          amount: "22.01",
          captured_amount: "22.01",
          authorized_amount: "22.01",
          status: "completed",
        });
        await db("payment").insert({
          id: "pay_" + id,
          payment_collection_id: "pc_" + id,
          payment_session_id: "ses_" + id,
          provider_id: "pp_stripe_stripe",
          amount: "22.01",
          raw_amount: JSON.stringify(raw),
          currency_code: "usd",
          captured_at: options.old
            ? "2020-01-01T00:00:00Z"
            : "2026-12-03T00:00:00Z",
        });
        await db("capture").insert({
          id: "cap_" + id,
          payment_id: "pay_" + id,
          amount: "22.01",
          raw_amount: JSON.stringify(raw),
        });
        await db("payment_session").insert({
          id: "ses_" + id,
          payment_collection_id: "pc_" + id,
          status: "authorized",
          currency_code: "usd",
          amount: "22.01",
        });
        await db("order_payment_collection").insert({
          id: "link_" + id,
          order_id: "order_" + id,
          payment_collection_id: "pc_" + id,
        });
        await db("cart").insert({
          id: "cart_" + id,
          currency_code: "usd",
          completed_at: "2026-12-03T00:00:00Z",
        });
        await db("order_cart").insert({
          id: "oc_" + id,
          cart_id: "cart_" + id,
          order_id: "order_" + id,
        });
        await db("cart_payment_collection").insert({
          id: "cp_" + id,
          cart_id: "cart_" + id,
          payment_collection_id: "pc_" + id,
        });
        await db("order_summary").insert({
          id: "sum_" + id,
          order_id: "order_" + id,
          version: 1,
          totals: JSON.stringify({
            paid_total: "22.01",
            transaction_total: "22.01",
            pending_difference: "0",
            refunded_total: "0",
            current_order_total: "22.01",
          }),
        });
        await db("order_transaction").insert({
          id: "txn_" + id,
          order_id: "order_" + id,
          version: 1,
          reference: "capture",
          reference_id: "cap_" + id,
          amount: "22.01",
          currency_code: "usd",
        });
        await db("order_item").insert({
          id: "item_" + id,
          order_id: "order_" + id,
        });
      };
      const source = async (id = "1") =>
        (
          await db.raw("select merchant_native_email_source(?) source", [
            "order_" + id,
          ])
        ).rows[0].source;
      await seed("1");
      assert.equal((await source()).amount, "22.01");
      const rejectsPatch = async (table, id, patch) => {
        const before = await db(table).where({ id }).first();
        await db(table).where({ id }).update(patch);
        assert.equal(
          await source(),
          null,
          `${table} ${JSON.stringify(patch)} must not qualify`,
        );
        await db(table).where({ id }).update(before);
      };
      for (const [table, id, patch] of [
        ["order", "order_1", { no_notification: true }],
        ["order", "order_1", { status: "canceled" }],
        ["order", "order_1", { version: 2 }],
        ["payment", "pay_1", { captured_at: null }],
        ["payment", "pay_1", { provider_id: "pp_system_default" }],
        ["payment", "pay_1", { currency_code: "sar" }],
        [
          "payment",
          "pay_1",
          { raw_amount: JSON.stringify({ value: "22.02" }) },
        ],
        ["payment_collection", "pc_1", { status: "authorized" }],
        ["payment_collection", "pc_1", { captured_amount: "11" }],
        [
          "capture",
          "cap_1",
          { amount: "11", raw_amount: JSON.stringify({ value: "11" }) },
        ],
        ["capture", "cap_1", { deleted_at: new Date() }],
        ["payment_session", "ses_1", { status: "pending" }],
        ["cart", "cart_1", { completed_at: null }],
        ["order_transaction", "txn_1", { amount: "21" }],
        ["order_item", "item_1", { return_requested_quantity: 1 }],
        [
          "order_summary",
          "sum_1",
          {
            totals: JSON.stringify({
              paid_total: 22.01,
              current_order_total: 22.01,
              transaction_total: 22.01,
              pending_difference: 1,
              refunded_total: 0,
            }),
          },
        ],
      ])
        await rejectsPatch(table, id, patch);
      for (const table of [
        "gateway_admission_order",
        "gateway_admission_accounting",
        "merchant_order_email",
        "merchant_order_refund",
      ]) {
        await db(table).insert({ order_id: "order_1" });
        assert.equal(await source(), null, table);
        await db(table).del();
      }
      await db("refund").insert({
        id: "refund_1",
        payment_id: "pay_1",
        deleted_at: new Date(),
      });
      assert.equal(await source(), null);
      await db("refund").del();
      await db("order_payment_collection").insert({
        id: "duplicate",
        order_id: "other",
        payment_collection_id: "pc_1",
      });
      assert.equal(await source(), null);
      await db("order_payment_collection").where({ id: "duplicate" }).del();
      await db("order_cart").insert({
        id: "duplicate",
        order_id: "other",
        cart_id: "cart_1",
      });
      assert.equal(await source(), null);
      await db("order_cart").where({ id: "duplicate" }).del();
      let sends = 0,
        loseResponse = false;
      const messages = [];
      const scope = {
        resolve(name) {
          return name === "notification"
            ? {
                async createNotifications(n) {
                  assert.ok(
                    await db("merchant_native_order_email")
                      .where({ order_id: n.resource_id, state: "unknown" })
                      .first(),
                  );
                  sends++;
                  messages.push(n);
                  if (loseResponse)
                    throw Error("synthetic lost provider response with secret");
                  return { ...n, status: "success", provider_id: "brevo" };
                },
              }
            : db;
        },
      };
      const results = await Promise.all([
        dispatchNativePaidEmail(scope),
        dispatchNativePaidEmail(scope),
      ]);
      assert.equal(results.filter((r) => r.state === "accepted").length, 1);
      assert.equal(sends, 1);
      assert.ok(messages[0].content.text.includes("22.01 USD"));
      assert.ok(messages[0].content.html.includes("Synthetic &lt;Store&gt;"));
      assert.equal(messages[0].idempotency_key, "paid-receipt-v1:order_1");
      await dispatchNativePaidEmail(scope);
      assert.equal(sends, 1);
      await seed("2", { locale: "ar" });
      loseResponse = true;
      assert.equal((await dispatchNativePaidEmail(scope)).state, "unknown");
      assert.equal(sends, 2);
      loseResponse = false;
      await dispatchNativePaidEmail(scope);
      assert.equal(sends, 2);
      assert.ok(messages[1].content.html.includes('dir="rtl"'));
      await seed("3");
      await db.raw(
        `create function fail_native_email_ack() returns trigger language plpgsql as $$ begin raise exception 'synthetic lost local ack';end $$;create trigger fail_native_email_ack before update on merchant_native_order_email for each row execute function fail_native_email_ack();`,
      );
      assert.equal((await dispatchNativePaidEmail(scope)).state, "unknown");
      assert.equal(sends, 3);
      await db.raw(
        "drop trigger fail_native_email_ack on merchant_native_order_email;drop function fail_native_email_ack();",
      );
      await dispatchNativePaidEmail(scope);
      assert.equal(sends, 3);
      await seed("4", { email: "invalid-email" });
      assert.equal((await dispatchNativePaidEmail(scope)).state, "review");
      assert.equal(sends, 3);
      await seed("5", { old: true });
      assert.equal((await dispatchNativePaidEmail(scope)).state, "idle");
      await assert.rejects(
        db("merchant_native_order_email").insert({
          order_id: "order_5",
          payment_id: "pay_5",
          source_hash: "a".repeat(64),
          message_hash: "b".repeat(64),
          state: "unknown",
        }),
      );
      await assert.rejects(
        db("merchant_native_order_email").where({ order_id: "order_1" }).del(),
      );
      await assert.rejects(
        db("merchant_native_order_email")
          .where({ order_id: "order_1" })
          .update({ state: "unknown", accepted_at: null }),
      );
      await assert.rejects(db.raw("truncate merchant_native_order_email"));
      const down = new Migration();
      await down.down();
      for (const sql of down.getQueries()) await assert.rejects(db.raw(sql));
      assert.equal(
        (await db("payment").where({ id: "pay_1" }).first()).amount,
        "22.01",
      );
      assert.equal(
        (await db("capture").where({ id: "cap_1" }).first()).amount,
        "22.01",
      );
    } finally {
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
