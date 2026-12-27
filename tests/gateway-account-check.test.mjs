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
const { probeConventionalAccount, verifyMerchantGateway } = require(
  base + "lib/payment-connection/merchant-probe.js",
);
const { accountCheckCommand, readAccountCheck } = require(
  base + "lib/payment-connection/account-check.js",
);
const { writeMerchantGatewayDraft } = require(
  base + "lib/payment-connection/gateway-drafts.js",
);
const { changeMerchantSelection } = require(
  base + "lib/payment-connection/merchant-checkout.js",
);
const { knex } = require("@medusajs/framework/mikro-orm/knex");
const migrationNames = [
  "Migration20261218110100",
  "Migration20261218120100",
  "Migration20261227000100",
];
const migrations = migrationNames.map(
  (name) =>
    require(base + `modules/gateway-settings/migrations/${name}.js`)[name],
);
async function migrate(db, M, direction = "up") {
  const m = new M();
  await m[direction]();
  await db.transaction(async (trx) => {
    for (const query of m.getQueries()) await trx.raw(query);
  });
}
const command = {
  environment: "live",
  draft_revision: 1,
  password: "synthetic",
  mfa_code: "",
  confirmation: "check_account_read_only",
};
test("account-read commands cannot request activation, supply credentials or coerce revisions", () => {
  assert.equal(accountCheckCommand(command).environment, "live");
  for (const patch of [
    { environment: ["live"] },
    { environment: "LIVE" },
    { draft_revision: 0 },
    { draft_revision: 2147483647 },
    { draft_revision: "1" },
    { confirmation: "enable_live_checkout" },
    { api_key: "secret" },
    { amount: 1 },
    { password: "" },
    { mfa_code: "abc" },
  ])
    assert.throws(() => accountCheckCommand({ ...command, ...patch }));
});
function accepted(gateway, live, url, options) {
  if (gateway === "stripe") {
    assert.equal(url, "https://api.stripe.com/v1/balance");
    assert.equal(options.method, "GET");
    return Response.json({
      object: "balance",
      livemode: live,
      available: [],
      pending: [],
    });
  }
  if (gateway === "moyasar") {
    assert.equal(url, "https://api.moyasar.com/v1/payments?per=1");
    assert.equal(options.method, "GET");
    return Response.json({ payments: [] });
  }
  assert.equal(
    url,
    (live ? "https://api.iyzipay.com" : "https://sandbox-api.iyzipay.com") +
      "/payment/bin/check",
  );
  assert.equal(options.method, "POST");
  const body = JSON.parse(options.body);
  assert.equal(body.binNumber, "554960");
  return Response.json({
    status: "success",
    binNumber: body.binNumber,
    conversationId: body.conversationId,
  });
}
test("live and test probes use their exact environment, bounded reads and explicit Stripe livemode evidence", async () => {
  for (const gateway of ["stripe", "iyzico", "moyasar"])
    for (const environment of ["test", "live"]) {
      let calls = 0;
      const credentials = {
        api_key: "synthetic-api",
        secret_key: `sk_${environment}_synthetic`,
      };
      const result = await probeConventionalAccount(
        gateway,
        credentials,
        async (url, options) => {
          calls++;
          assert.equal(options.redirect, "error");
          assert.equal(options.credentials, "omit");
          assert.ok(options.signal);
          return accepted(gateway, environment === "live", url, options);
        },
        environment,
      );
      assert.equal(result, "read_confirmed");
      assert.equal(calls, 1);
    }
  assert.equal(
    await probeConventionalAccount(
      "stripe",
      { secret_key: "sk_live_synthetic" },
      async () =>
        Response.json({
          object: "balance",
          livemode: false,
          available: [],
          pending: [],
        }),
      "live",
    ),
    "unavailable",
  );
  let calls = 0;
  assert.equal(
    await probeConventionalAccount(
      "stripe",
      { secret_key: "sk_test_synthetic" },
      async () => {
        calls++;
        throw Error("must not call");
      },
      "live",
    ),
    "read_rejected",
  );
  assert.equal(calls, 0);
  await assert.rejects(
    probeConventionalAccount(
      "constructor",
      {},
      async () => assert.fail("network"),
      "live",
    ),
  );
});
test("actual PostgreSQL live account evidence is private, immutable, revision-bound and cannot enable test/live checkout", async () => {
  const dir = await mkdtemp(resolve(".local/gateway-account-check-"));
  const listener = createServer();
  await new Promise((ok) => listener.listen(0, "127.0.0.1", ok));
  const port = listener.address().port;
  await new Promise((ok) => listener.close(ok));
  const password = randomBytes(24).toString("hex");
  const pg = new EmbeddedPostgres({
    databaseDir: resolve(dir, "data"),
    user: "account_check_test",
    password,
    port,
    persistent: false,
    initdbFlags: ["--locale=C", "--lc-messages=C", "--encoding=UTF8"],
    postgresFlags: ["-h", "127.0.0.1"],
    onLog() {},
    onError() {},
  });
  const env = {
    GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED: "true",
    PAYMENT_INSTALLATION_ID: "account-check-only",
    PAYMENT_CREDENTIAL_ACTIVE_KEY_ID: "k1",
    PAYMENT_CREDENTIAL_KEYS: JSON.stringify({
      k1: randomBytes(32).toString("base64"),
    }),
  };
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
        user: "account_check_test",
        password,
        database: "postgres",
      },
      pool: { min: 0, max: 6 },
    });
    for (const M of migrations) await migrate(db, M);
    await db.raw(
      "create table gateway_connection(id text primary key,state text)",
    );
    const scope = {
      resolve(key) {
        if (key === "__pg_connection__") return db;
        throw Error("Unexpected dependency " + key);
      },
    };
    const actor = "user_synthetic";
    for (const gateway of ["stripe", "iyzico", "moyasar"]) {
      const credentials =
        gateway === "iyzico"
          ? { api_key: "synthetic-api-key", secret_key: "synthetic-secret-key" }
          : {
              secret_key: "sk_live_synthetic",
              publishable_key: "pk_live_synthetic",
              webhook_secret:
                gateway === "stripe"
                  ? "whsec_synthetic"
                  : "moyasar-webhook-synthetic",
            };
      await writeMerchantGatewayDraft(
        scope,
        gateway,
        actor,
        { operation: "save", environment: "live", revision: 0, credentials },
        env,
      );
      let status = await readAccountCheck(scope, gateway, "live", env);
      assert.equal(status.result, "not_checked");
      assert.equal(status.activation_allowed, false);
      await assert.rejects(
        verifyMerchantGateway(
          scope,
          gateway,
          actor,
          1,
          { ...env, GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED: "false" },
          async () => assert.fail("network"),
          "live",
        ),
      );
      await verifyMerchantGateway(
        scope,
        gateway,
        actor,
        1,
        env,
        async (url, options) => accepted(gateway, true, url, options),
        "live",
      );
      status = await readAccountCheck(scope, gateway, "live", env);
      assert.equal(status.result, "read_confirmed");
      assert.equal(status.scope, "account_read_only");
      for (const secret of [
        "sk_live_synthetic",
        "credential_version_id",
        "sealed_credentials",
      ])
        assert.ok(!JSON.stringify(status).includes(secret));
      assert.equal(
        (await readAccountCheck(scope, gateway, "test", env)).result,
        "not_checked",
      );
      await assert.rejects(
        changeMerchantSelection(
          scope,
          actor,
          { operation: "enable", revision: 0, gateway, draft_revision: 1 },
          {
            ...env,
            MERCHANT_TEST_CHECKOUT_ENABLED: "true",
            PAYMENT_STOREFRONT_ORIGIN: "https://store.example.test",
            PAYMENT_CHECKOUT_BRIDGE_SECRET:
              "synthetic-independent-bridge-secret-more-than32",
          },
        ),
      );
      assert.equal(
        Number(
          (await db("merchant_payment_session").count("* as n").first()).n,
        ),
        0,
      );
      await assert.rejects(
        db("merchant_gateway_verification")
          .where({ gateway })
          .update({ result: "read_rejected" }),
      );
      await assert.rejects(
        verifyMerchantGateway(
          scope,
          gateway,
          actor,
          1,
          env,
          async () => {
            await writeMerchantGatewayDraft(
              scope,
              gateway,
              actor,
              {
                operation: "save",
                environment: "live",
                revision: 1,
                credentials,
              },
              env,
            );
            return gateway === "stripe"
              ? Response.json({
                  object: "balance",
                  livemode: true,
                  available: [],
                  pending: [],
                })
              : gateway === "moyasar"
                ? Response.json({ payments: [] })
                : Response.json({ status: "failure" });
          },
          "live",
        ),
      );
      assert.equal(
        (await readAccountCheck(scope, gateway, "live", env)).result,
        "not_checked",
      );
      await verifyMerchantGateway(
        scope,
        gateway,
        actor,
        2,
        env,
        async () => new Response("", { status: 401 }),
        "live",
      );
      assert.equal(
        (await readAccountCheck(scope, gateway, "live", env)).result,
        "read_rejected",
      );
      await writeMerchantGatewayDraft(
        scope,
        gateway,
        actor,
        { operation: "disable", environment: "live", revision: 2 },
        env,
      );
      assert.equal(
        (await readAccountCheck(scope, gateway, "live", env)).result,
        "not_checked",
      );
    }
    await assert.rejects(db.raw("truncate merchant_gateway_verification"));
    await assert.rejects(
      migrate(db, migrations[2], "down"),
      /Live account evidence exists/,
    );
  } finally {
    if (db) await db.destroy();
    if (started) await pg.stop();
    await rm(dir, { recursive: true, force: true });
  }
});
