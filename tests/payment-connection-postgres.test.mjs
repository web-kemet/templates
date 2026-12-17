// Fresh disposable PostgreSQL cluster only. Never loads .env, uses DATABASE_URL, or contacts provider.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtemp, mkdir, rm, readdir } from "node:fs/promises";
import { randomBytes, createHash, createHmac } from "node:crypto";
import { createServer } from "node:net";
import { resolve } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
const requireBackend = createRequire(
  new URL("../apps/backend/package.json", import.meta.url),
);
const { knex } = requireBackend("@medusajs/framework/mikro-orm/knex");
const { ContainerRegistrationKeys } = requireBackend(
  "@medusajs/framework/utils",
);
const {
  readConnectionDraft,
  saveConnectionDraft,
  disableConnectionDraft,
  admitConnectionStepup,
  checkConnectionMerchantRead,
} = requireBackend("./.medusa/server/src/lib/payment-connection/repository.js");
const { lockAdmissionConnectionVersion } = requireBackend(
  "./.medusa/server/src/lib/checkout-persistence/connection-version.js",
);
const { readVersionedAdmissionSettlement } = requireBackend(
  "./.medusa/server/src/lib/checkout-persistence/versioned-settlement.js",
);
const { lockSettlementReadForAdmission } = requireBackend(
  "./.medusa/server/src/lib/checkout-persistence/lock-settlement-read.js",
);
const probeLockedRead = requireBackend(
  "../../tests/fixtures/locked-settlement-read.cjs",
);
const { reserveOrderAdmission } = requireBackend(
  "./.medusa/server/src/lib/checkout-persistence/reserve-admission.js",
);
const { checkoutOrderQuoteHash } = requireBackend(
  "./.medusa/server/src/lib/checkout-persistence/order-quote.js",
);
const migrations = [
  "Migration20261216112528",
  "Migration20261216120942",
  "Migration20261216122713",
  "Migration20261218110100",
];
const classes = migrations.map(
  (name) =>
    requireBackend(
      `./.medusa/server/src/modules/gateway-settings/migrations/${name}.js`,
    )[name],
);
async function migrate(db, Class, direction) {
  const migration = new Class();
  await migration[direction]();
  await db.transaction(async (trx) => {
    for (const query of migration.getQueries()) await trx.raw(query);
  });
}
async function freePort() {
  const server = createServer();
  await new Promise((ok, fail) => {
    server.once("error", fail);
    server.listen(0, "127.0.0.1", ok);
  });
  const port = server.address().port;
  await new Promise((ok, fail) =>
    server.close((err) => (err ? fail(err) : ok())),
  );
  return port;
}
test(
  "payment-connection repository on disposable PostgreSQL",
  { timeout: 90000 },
  async (t) => {
    const root = resolve(".local");
    await mkdir(root, { recursive: true, mode: 0o700 });
    const dir = await mkdtemp(resolve(root, "payment-connection-test-"));
    const port = await freePort(),
      password = randomBytes(24).toString("hex");
    const pg = new EmbeddedPostgres({
      databaseDir: resolve(dir, "data"),
      user: "isolated_test",
      password,
      port,
      persistent: false,
      initdbFlags: ["--locale=C", "--lc-messages=C", "--encoding=UTF8"],
      postgresFlags: ["-h", "127.0.0.1"],
      onLog() {},
      onError() {},
    });
    let db;
    const env = {
      GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED: "true",
      PAYMENT_INSTALLATION_ID: "disposable-test",
      PAYMENT_CREDENTIAL_ACTIVE_KEY_ID: "testkey",
      PAYMENT_CREDENTIAL_KEYS: JSON.stringify({
        testkey: randomBytes(32).toString("base64"),
      }),
    };
    const original = Object.fromEntries(
      Object.keys(env).map((key) => [key, process.env[key]]),
    );
    Object.assign(process.env, env);
    try {
      await pg.initialise();
      await pg.start();
      db = knex({
        client: "pg",
        connection: {
          host: "127.0.0.1",
          port,
          user: "isolated_test",
          password,
          database: "postgres",
        },
        pool: { min: 0, max: 5 },
      });
      const scope = {
        resolve(key) {
          assert.equal(key, ContainerRegistrationKeys.PG_CONNECTION);
          return db;
        },
      };
      const save = (revision) =>
        saveConnectionDraft(
          scope,
          "user_owner",
          revision,
          "synthetic-api-key-not-live",
          "synthetic-ipn-secret-not-live-123456789",
        );
      const counts = async () =>
        Promise.all(
          ["gateway_credential_version", "gateway_connection_audit"].map(
            async (table) =>
              Number((await db(table).count("* as n").first()).n),
          ),
        );
      await t.test(
        "all gateway migrations apply only to scratch cluster",
        async () => {
          for (const Class of classes) await migrate(db, Class, "up");
          await migrate(db, classes[3], "down");
          await migrate(db, classes[3], "up");
          assert.equal((await readConnectionDraft(scope)).revision, 0);
          await assert.rejects(disableConnectionDraft(scope, "user_owner", 0));
          assert.equal((await db("gateway_connection")).length, 0); // ensure insert rolled back
        },
      );
      await t.test(
        "conventional gateway drafts are isolated, encrypted, revisioned and append-only",
        async () => {
          const {
            readMerchantGatewayDraft,
            writeMerchantGatewayDraft,
            merchantGatewayCommand,
          } = requireBackend(
            "./.medusa/server/src/lib/payment-connection/gateway-drafts.js",
          );
          const { openCredential } = requireBackend(
            "./.medusa/server/src/lib/payment-connection/vault.js",
          );
          const credentials = {
            secret_key: "sk_test_syntheticOnly",
            publishable_key: "pk_test_syntheticOnly",
            webhook_secret: "whsec_syntheticOnly",
          };
          const command = merchantGatewayCommand({
            operation: "save",
            environment: "test",
            revision: 0,
            password: "synthetic",
            mfa_code: "",
            credentials,
          });
          assert.equal(
            (await readMerchantGatewayDraft(scope, "stripe", "test")).revision,
            0,
          );
          const races = await Promise.allSettled([
            writeMerchantGatewayDraft(scope, "stripe", "user_owner", command),
            writeMerchantGatewayDraft(scope, "stripe", "user_owner", command),
          ]);
          assert.equal(races.filter((r) => r.status === "fulfilled").length, 1);
          assert.equal((await db("merchant_gateway_version")).length, 1);
          assert.equal((await db("merchant_gateway_audit")).length, 1);
          const projection = await readMerchantGatewayDraft(
            scope,
            "stripe",
            "test",
          );
          assert.equal(projection.revision, 1);
          assert.equal(projection.activation_allowed, false);
          assert.equal(projection.verification, "not_checked");
          assert.ok(!JSON.stringify(projection).includes("sk_test"));
          const version = await db("merchant_gateway_version").first();
          assert.ok(!JSON.stringify(version).includes("sk_test_syntheticOnly"));
          const context = {
            installation: env.PAYMENT_INSTALLATION_ID,
            version: version.id,
            field: "merchant_secret",
            gateway: "stripe",
            environment: "test",
            credentialName: "secret_key",
          };
          assert.equal(
            openCredential(version.sealed_credentials.secret_key, context),
            credentials.secret_key,
          );
          for (const patch of [
            { gateway: "moyasar" },
            { environment: "live" },
            { credentialName: "publishable_key" },
            { version: "gcv_" + "a".repeat(32) },
          ])
            assert.throws(
              () =>
                openCredential(version.sealed_credentials.secret_key, {
                  ...context,
                  ...patch,
                }),
              /Payment vault unavailable/,
            );
          assert.equal(
            (await readMerchantGatewayDraft(scope, "stripe", "live")).revision,
            0,
          );
          assert.equal(
            (await readMerchantGatewayDraft(scope, "iyzico", "test")).revision,
            0,
          );
          assert.equal(
            (await readMerchantGatewayDraft(scope, "moyasar", "test")).revision,
            0,
          );
          await assert.rejects(
            writeMerchantGatewayDraft(scope, "stripe", "user_owner", {
              ...command,
              environment: "live",
            }),
            /mode mismatch/,
          );
          await assert.rejects(
            db("merchant_gateway_version").update({ actor_id: "user_other" }),
            /append-only/,
          );
          await assert.rejects(
            db("merchant_gateway_audit").delete(),
            /append-only/,
          );
          await assert.rejects(
            db.raw("truncate merchant_gateway_version cascade"),
            /append-only/,
          );
          const disabled = await writeMerchantGatewayDraft(
            scope,
            "stripe",
            "user_owner",
            { ...command, operation: "disable", revision: 1 },
          );
          assert.equal(disabled.state, "disabled");
          assert.equal(disabled.credential_present, false);
          assert.equal(disabled.revision, 2);
          assert.equal((await db("merchant_gateway_version")).length, 1);
          assert.equal((await db("merchant_gateway_audit")).length, 2);
          const rotated = await writeMerchantGatewayDraft(
            scope,
            "stripe",
            "user_owner",
            { ...command, revision: 2 },
          );
          const { readMerchantGatewayVersion } = requireBackend(
            "./.medusa/server/src/lib/payment-connection/gateway-drafts.js",
          );
          assert.deepEqual(
            await readMerchantGatewayVersion(
              scope,
              "stripe",
              "test",
              version.id,
            ),
            credentials,
          );
          await assert.rejects(
            readMerchantGatewayVersion(scope, "stripe", "live", version.id),
            /unavailable/,
          );
          await assert.rejects(
            readMerchantGatewayVersion(scope, "moyasar", "test", version.id),
            /unavailable/,
          );
          const { createVersionedStripeProvider } = requireBackend(
            "./.medusa/server/src/lib/payment-connection/stripe-version.js",
          );
          const oldProvider = await createVersionedStripeProvider(
            scope,
            "test",
            version.id,
            { capture: true },
          );
          assert.equal(oldProvider.options.apiKey, credentials.secret_key);
          assert.equal(oldProvider.options.automaticPaymentMethods, true);
          const nextProvider = await createVersionedStripeProvider(
            scope,
            "test",
            version.id,
            { capture: false },
          );
          assert.notEqual(oldProvider, nextProvider);
          assert.equal(oldProvider.options.capture, true);
          assert.equal(nextProvider.options.capture, false);
          assert.equal(rotated.revision, 3);
          assert.equal((await db("merchant_gateway_version")).length, 2);
          for (const gateway of ["iyzico", "moyasar"]) {
            const result = await writeMerchantGatewayDraft(
              scope,
              gateway,
              "user_owner",
              {
                ...command,
                credentials:
                  gateway === "iyzico"
                    ? {
                        api_key: "syntheticIyzicoAPI",
                        secret_key: "syntheticIyzicoSecret",
                      }
                    : credentials,
              },
            );
            assert.equal(result.state, "configured");
            assert.equal(result.gateway, gateway);
          }
          const beforeAuditFailure = await db("merchant_gateway_draft")
            .where({ gateway: "iyzico", environment: "test" })
            .first();
          const countBefore = Number(
            (await db("merchant_gateway_version").count("* as n").first()).n,
          );
          await db.raw(
            "create function fail_merchant_gateway_audit() returns trigger language plpgsql as $$ begin raise exception 'synthetic audit write failure';end $$; create trigger fail_merchant_gateway_audit before insert on merchant_gateway_audit for each row execute function fail_merchant_gateway_audit()",
          );
          try {
            await assert.rejects(
              writeMerchantGatewayDraft(scope, "iyzico", "user_owner", {
                ...command,
                revision: 1,
                credentials: {
                  api_key: "syntheticReplacementAPI",
                  secret_key: "syntheticReplacementSecret",
                },
              }),
              /synthetic audit write failure/,
            );
            assert.deepEqual(
              await db("merchant_gateway_draft")
                .where({ gateway: "iyzico", environment: "test" })
                .first(),
              beforeAuditFailure,
            );
            assert.equal(
              Number(
                (await db("merchant_gateway_version").count("* as n").first())
                  .n,
              ),
              countBefore,
            );
          } finally {
            await db.raw(
              "drop trigger fail_merchant_gateway_audit on merchant_gateway_audit;drop function fail_merchant_gateway_audit()",
            );
          }
          await assert.rejects(
            migrate(db, classes[3], "down"),
            /Cannot downgrade/,
          );
        },
      );
      await t.test(
        "merchant sandbox selection pins old accounts across disable/switch and blocks uncertain replay",
        async () => {
          const Class = requireBackend(
            "./.medusa/server/src/modules/gateway-settings/migrations/Migration20261218120100.js",
          ).Migration20261218120100;
          await migrate(db, Class, "up");
          await migrate(db, Class, "down");
          await migrate(db, Class, "up");
          const checkout = requireBackend(
            "./.medusa/server/src/lib/payment-connection/merchant-checkout.js",
          );
          const { verifyMerchantGateway } = requireBackend(
            "./.medusa/server/src/lib/payment-connection/merchant-probe.js",
          );
          const { writeMerchantGatewayDraft, merchantGatewayCommand } =
            requireBackend(
              "./.medusa/server/src/lib/payment-connection/gateway-drafts.js",
            );
          const mode = {
            ...env,
            MERCHANT_TEST_CHECKOUT_ENABLED: "true",
            PAYMENT_STOREFRONT_ORIGIN: "https://store.example.test",
            PAYMENT_CHECKOUT_BRIDGE_SECRET:
              "synthetic-merchant-bridge-secret-at-least32",
          };
          let draft = await db("merchant_gateway_draft")
            .where({ gateway: "stripe", environment: "test" })
            .first();
          const input = {
            operation: "enable",
            revision: 0,
            gateway: "stripe",
            draft_revision: draft.revision,
          };
          await assert.rejects(
            checkout.changeMerchantSelection(scope, "user_owner", input, mode),
            /verification/,
          );
          const transport = async () =>
            Response.json({
              object: "balance",
              livemode: false,
              available: [],
              pending: [],
            });
          await verifyMerchantGateway(
            scope,
            "stripe",
            "user_owner",
            draft.revision,
            mode,
            transport,
          );
          await verifyMerchantGateway(
            scope,
            "stripe",
            "user_owner",
            draft.revision,
            mode,
            async () => new Response("", { status: 401 }),
          );
          await assert.rejects(
            checkout.changeMerchantSelection(scope, "user_owner", input, mode),
            /verification/,
          );
          await verifyMerchantGateway(
            scope,
            "stripe",
            "user_owner",
            draft.revision,
            mode,
            transport,
          );
          const race = await Promise.allSettled([
            checkout.changeMerchantSelection(scope, "user_owner", input, mode),
            checkout.changeMerchantSelection(scope, "user_owner", input, mode),
          ]);
          assert.equal(race.filter((r) => r.status === "fulfilled").length, 1);
          const first = await checkout.reserveMerchantSession(
            scope,
            "stripe",
            {
              session_id: "payses_merchantOld",
              amount: "12.34",
              currency_code: "usd",
            },
            mode,
          );
          await assert.rejects(
            checkout.reserveMerchantSession(
              scope,
              "stripe",
              {
                session_id: "payses_merchantOld",
                amount: "12.34",
                currency_code: "usd",
              },
              mode,
            ),
            /duplicate key/,
          );
          await checkout.changeMerchantSelection(
            scope,
            "user_owner",
            { operation: "disable", revision: 1 },
            mode,
          );
          await assert.rejects(
            checkout.reserveMerchantSession(
              scope,
              "stripe",
              {
                session_id: "payses_disabled",
                amount: 1,
                currency_code: "usd",
              },
              mode,
            ),
            /not selected/,
          );
          assert.equal(
            (
              await checkout.merchantSessionConfiguration(
                scope,
                "stripe",
                "payses_merchantOld",
                mode,
              )
            ).pin.credential_version_id,
            first.pin.credential_version_id,
          );
          await assert.rejects(
            checkout.merchantSessionConfiguration(
              scope,
              "moyasar",
              "payses_merchantOld",
              mode,
            ),
            /unavailable/,
          );
          const command = merchantGatewayCommand({
            operation: "save",
            environment: "test",
            revision: draft.revision,
            password: "synthetic",
            mfa_code: "",
            credentials: {
              secret_key: "sk_test_rotatedMerchant",
              publishable_key: "pk_test_rotatedMerchant",
              webhook_secret: "whsec_rotatedMerchant",
            },
          });
          await writeMerchantGatewayDraft(
            scope,
            "stripe",
            "user_owner",
            command,
          );
          draft = await db("merchant_gateway_draft")
            .where({ gateway: "stripe", environment: "test" })
            .first();
          await assert.rejects(
            checkout.changeMerchantSelection(
              scope,
              "user_owner",
              { ...input, revision: 2, draft_revision: draft.revision },
              mode,
            ),
            /verification/,
          );
          await verifyMerchantGateway(
            scope,
            "stripe",
            "user_owner",
            draft.revision,
            mode,
            transport,
          );
          await checkout.changeMerchantSelection(
            scope,
            "user_owner",
            { ...input, revision: 2, draft_revision: draft.revision },
            mode,
          );
          const next = await checkout.reserveMerchantSession(
            scope,
            "stripe",
            {
              session_id: "payses_merchantNew",
              amount: 1,
              currency_code: "usd",
            },
            mode,
          );
          assert.notEqual(
            first.pin.credential_version_id,
            next.pin.credential_version_id,
          );
          assert.notEqual(
            first.credentials.secret_key,
            next.credentials.secret_key,
          );
          assert.deepEqual(
            (
              await checkout.merchantSessionConfiguration(
                scope,
                "stripe",
                "payses_merchantOld",
                mode,
              )
            ).credentials,
            first.credentials,
          );
          for (const table of [
            "merchant_payment_session",
            "merchant_payment_selection_audit",
            "merchant_gateway_verification",
          ]) {
            await assert.rejects(db(table).delete(), /append-only/);
            await assert.rejects(
              db.raw(`truncate ${table} cascade`),
              /append-only/,
            );
          }
          await assert.rejects(migrate(db, Class, "down"), /Cannot downgrade/);
        },
      );
      await t.test(
        "concurrent initial saves have exactly one winner and no orphan evidence",
        async () => {
          const results = await Promise.allSettled([save(0), save(0)]);
          assert.equal(
            results.filter((r) => r.status === "fulfilled").length,
            1,
          );
          assert.deepEqual(await counts(), [1, 1]);
          assert.equal((await readConnectionDraft(scope)).revision, 1);
          const stored = JSON.stringify(await db("gateway_credential_version"));
          assert.ok(!stored.includes("synthetic-api-key-not-live"));
          assert.ok(!stored.includes("synthetic-ipn-secret-not-live"));
        },
      );
      let version;
      await t.test(
        "disable retains credential pointer/version and records one audited revision",
        async () => {
          version = (await db("gateway_connection").first())
            .credential_version_id;
          const result = await disableConnectionDraft(scope, "user_owner", 1);
          assert.equal(result.state, "disabled");
          assert.equal(result.revision, 2);
          assert.equal(result.credential_present, true);
          assert.equal(result.activation_allowed, false);
          assert.equal(
            (await db("gateway_connection").first()).credential_version_id,
            version,
          );
          assert.deepEqual(await counts(), [1, 2]);
          assert.equal(
            (
              await db("gateway_connection_audit")
                .where({ revision: 2 })
                .first()
            ).operation,
            "draft_disabled",
          );
          assert.ok(!JSON.stringify(result).includes(version));
          await assert.rejects(disableConnectionDraft(scope, "user_owner", 1));
          await assert.rejects(disableConnectionDraft(scope, "user_owner", 2));
          assert.deepEqual(await counts(), [1, 2]);
        },
      );
      await t.test(
        "save versus disable race serializes by revision",
        async () => {
          await save(2);
          const results = await Promise.allSettled([
            save(3),
            disableConnectionDraft(scope, "user_owner", 3),
          ]);
          assert.equal(
            results.filter((r) => r.status === "fulfilled").length,
            1,
          );
          const current = await readConnectionDraft(scope);
          assert.equal(current.revision, 4);
          assert.equal((await db("gateway_connection_audit")).length, 4);
          if (current.state === "disabled") await save(4);
        },
      );
      await t.test("audit failure rolls back state and revision", async () => {
        const before = await readConnectionDraft(scope),
          beforeCounts = await counts();
        await db.raw(
          `create function reject_disable_test() returns trigger language plpgsql as $$ begin if new.operation = 'draft_disabled' then raise exception 'injected test fault'; end if; return new; end $$;`,
        );
        await db.raw(
          `create trigger reject_disable_test before insert on gateway_connection_audit for each row execute function reject_disable_test();`,
        );
        await assert.rejects(
          disableConnectionDraft(scope, "user_owner", before.revision),
        );
        assert.deepEqual(await readConnectionDraft(scope), before);
        assert.deepEqual(await counts(), beforeCounts);
        await db.raw(
          "drop trigger reject_disable_test on gateway_connection_audit; drop function reject_disable_test();",
        );
      });
      await t.test(
        "failed save audit leaves no new credential version or pointer change",
        async () => {
          const before = await readConnectionDraft(scope),
            beforeCounts = await counts();
          await db.raw(
            `create function reject_save_test() returns trigger language plpgsql as $$ begin if new.operation = 'draft_saved' then raise exception 'injected save fault'; end if; return new; end $$;`,
          );
          await db.raw(
            `create trigger reject_save_test before insert on gateway_connection_audit for each row execute function reject_save_test();`,
          );
          await assert.rejects(save(before.revision));
          assert.deepEqual(await readConnectionDraft(scope), before);
          assert.deepEqual(await counts(), beforeCounts);
          await db.raw(
            "drop trigger reject_save_test on gateway_connection_audit; drop function reject_save_test();",
          );
        },
      );
      await t.test(
        "active/ready/draining, deleted and exhausted rows fail closed",
        async () => {
          const before = await db("gateway_connection").first();
          for (const state of ["ready", "enabled", "draining"]) {
            await db("gateway_connection").update({ state });
            await assert.rejects(
              disableConnectionDraft(scope, "user_owner", before.revision),
            );
            await assert.rejects(save(before.revision));
          }
          await db("gateway_connection").update({
            state: "configured",
            revision: 2147483647,
          });
          await assert.rejects(
            disableConnectionDraft(scope, "user_owner", 2147483647),
          );
          await db("gateway_connection").update({
            revision: before.revision,
            deleted_at: db.fn.now(),
          });
          await assert.rejects(
            disableConnectionDraft(scope, "user_owner", before.revision),
          );
          await db("gateway_connection").update({ deleted_at: null });
        },
      );
      await t.test(
        "read check binds current version/revision and never enables",
        async () => {
          const before = await readConnectionDraft(scope),
            original = await db("gateway_connection").first();
          const result = await checkConnectionMerchantRead(
            scope,
            "user_owner",
            before.revision,
            async () =>
              new Response('{"currencies":["btc"]}', {
                headers: { "content-type": "application/json" },
              }),
          );
          assert.equal(result.api_key_check, "merchant_read_confirmed");
          assert.equal(result.revision, before.revision + 1);
          assert.equal(result.activation_allowed, false);
          assert.equal(result.state, "configured");
          assert.equal(result.verification, "not_verified");
          assert.equal(
            (await db("gateway_connection").first()).credential_version_id,
            original.credential_version_id,
          );
          assert.equal(
            (await readConnectionDraft(scope)).api_key_check,
            "merchant_read_confirmed",
          );
          let calls = 0;
          await assert.rejects(
            checkConnectionMerchantRead(
              scope,
              "user_owner",
              before.revision,
              async () => {
                calls++;
                throw Error("must not fetch stale version");
              },
            ),
          );
          assert.equal(calls, 0);
          const realNow = Date.now;
          Date.now = () => realNow() + 900001;
          try {
            assert.equal(
              (await readConnectionDraft(scope)).api_key_check,
              "expired",
            );
          } finally {
            Date.now = realNow;
          }
          await save(result.revision);
          assert.equal(
            (await readConnectionDraft(scope)).api_key_check,
            "not_checked",
          );
        },
      );
      await t.test(
        "replacement during probe proceeds; stale result cannot attach",
        async () => {
          const before = await readConnectionDraft(scope),
            beforeCount = Number(
              (
                await db("gateway_connection_audit")
                  .where("operation", "like", "merchant_read_%")
                  .count("* as n")
                  .first()
              ).n,
            );
          await assert.rejects(
            checkConnectionMerchantRead(
              scope,
              "user_owner",
              before.revision,
              async () => {
                await save(before.revision);
                return new Response('{"currencies":[]}', {
                  headers: { "content-type": "application/json" },
                });
              },
            ),
            /Draft changed/,
          );
          assert.equal(
            (await readConnectionDraft(scope)).api_key_check,
            "not_checked",
          );
          assert.equal(
            Number(
              (
                await db("gateway_connection_audit")
                  .where("operation", "like", "merchant_read_%")
                  .count("* as n")
                  .first()
              ).n,
            ),
            beforeCount,
          );
        },
      );
      await t.test(
        "rejected read check is persisted without granting activation",
        async () => {
          const before = await readConnectionDraft(scope);
          const result = await checkConnectionMerchantRead(
            scope,
            "user_owner",
            before.revision,
            async () => new Response("sensitive text", { status: 401 }),
          );
          assert.equal(result.api_key_check, "merchant_read_rejected");
          assert.equal(result.activation_allowed, false);
          assert.equal(
            (await readConnectionDraft(scope)).api_key_check,
            "merchant_read_rejected",
          );
        },
      );
      await t.test(
        "concurrent probes commit only one revision-bound result",
        async () => {
          const before = await readConnectionDraft(scope);
          let arrived = 0,
            release;
          const both = new Promise((resolve) => {
            release = resolve;
          });
          const transport = async () => {
            if (++arrived === 2) release();
            await both;
            return new Response('{"currencies":[]}', {
              headers: { "content-type": "application/json" },
            });
          };
          const results = await Promise.allSettled([
            checkConnectionMerchantRead(
              scope,
              "user_owner",
              before.revision,
              transport,
            ),
            checkConnectionMerchantRead(
              scope,
              "user_owner",
              before.revision,
              transport,
            ),
          ]);
          assert.equal(
            results.filter((r) => r.status === "fulfilled").length,
            1,
          );
          assert.equal(
            (await readConnectionDraft(scope)).revision,
            before.revision + 1,
          );
        },
      );
      await t.test(
        "probe audit fault rolls back revision and preserves preceding evidence",
        async () => {
          const before = await readConnectionDraft(scope);
          await db.raw(
            `create function reject_probe_test() returns trigger language plpgsql as $$ begin if new.operation like 'merchant_read_%' then raise exception 'injected probe fault'; end if; return new; end $$;`,
          );
          await db.raw(
            `create trigger reject_probe_test before insert on gateway_connection_audit for each row execute function reject_probe_test();`,
          );
          await assert.rejects(
            checkConnectionMerchantRead(
              scope,
              "user_owner",
              before.revision,
              async () => new Response("private", { status: 401 }),
            ),
          );
          assert.deepEqual(await readConnectionDraft(scope), before);
          await db.raw(
            "drop trigger reject_probe_test on gateway_connection_audit; drop function reject_probe_test();",
          );
        },
      );
      await t.test(
        "probe flag and vault binding fail before transport",
        async () => {
          const before = await readConnectionDraft(scope);
          let calls = 0;
          const transport = async () => {
            calls++;
            throw Error("must not call");
          };
          process.env.GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED = "false";
          await assert.rejects(
            checkConnectionMerchantRead(
              scope,
              "user_owner",
              before.revision,
              transport,
            ),
          );
          process.env.GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED = "true";
          process.env.PAYMENT_INSTALLATION_ID = "other-installation";
          try {
            await assert.rejects(
              checkConnectionMerchantRead(
                scope,
                "user_owner",
                before.revision,
                transport,
              ),
            );
          } finally {
            process.env.PAYMENT_INSTALLATION_ID = env.PAYMENT_INSTALLATION_ID;
          }
          assert.equal(calls, 0);
        },
      );
      await t.test(
        "credential/audit evidence cannot update, delete, truncate or detach through FK deletion",
        async () => {
          for (const table of [
            "gateway_credential_version",
            "gateway_connection_audit",
          ]) {
            await assert.rejects(
              db(table).update({ deleted_at: db.fn.now() }),
              /append-only/,
            );
            await assert.rejects(db(table).delete(), /append-only/);
            await assert.rejects(
              db.raw(`truncate table ${table} cascade`),
              /append-only/,
            );
          }
          await assert.rejects(
            db("gateway_connection").update({
              credential_version_id: "gcv_missing",
            }),
            /foreign key/,
          );
          await assert.rejects(
            migrate(db, classes[2], "down"),
            /merchant read evidence/,
          );
          await assert.rejects(
            migrate(db, classes[1], "down"),
            /draft disable evidence/,
          );
          await assert.rejects(
            migrate(db, classes[0], "down"),
            /evidence exists/,
          );
        },
      );
      await t.test(
        "shared step-up throttle admits only one concurrent attempt and persists rejection",
        async () => {
          const results = await Promise.allSettled([
            admitConnectionStepup(scope),
            admitConnectionStepup(scope),
          ]);
          assert.equal(
            results.filter((r) => r.status === "fulfilled").length,
            1,
          );
          assert.equal(
            (await db("gateway_connection").first()).stepup_attempts,
            1,
          );
          await assert.rejects(admitConnectionStepup(scope), /Try later/);
          // Advance only scratch-row evidence to exercise fifth-attempt limit without clock sleeps.
          for (let n = 2; n <= 5; n++) {
            await db("gateway_connection").update({
              stepup_last_at: db.raw("now() - interval '61 seconds'"),
            });
            await admitConnectionStepup(scope);
          }
          await db("gateway_connection").update({
            stepup_last_at: db.raw("now() - interval '61 seconds'"),
          });
          await assert.rejects(admitConnectionStepup(scope), /Try later/);
          assert.equal(
            (await db("gateway_connection").first()).stepup_attempts,
            5,
          );
        },
      );
      await t.test(
        "admission credential metadata locks are version-aware without reading secrets",
        async () => {
          const prior = await db("gateway_connection")
            .where({ id: "nowpayments" })
            .first();
          // Synthetic state setup ONLY in this already disposable DB. No activation API runs.
          await db("gateway_connection")
            .where({ id: "nowpayments" })
            .update({ state: "enabled" });
          const read = (expected) =>
            db.transaction(async (trx) => {
              await trx.raw("set local lock_timeout='500ms'");
              return lockAdmissionConnectionVersion(
                trx,
                env.PAYMENT_INSTALLATION_ID,
                expected,
              );
            });
          try {
            const version = await read();
            assert.equal(version.schema, "admission-connection-v1");
            assert.equal(version.state, "enabled");
            assert.equal(version.revision, prior.revision);
            assert.equal(
              version.credential_version_id,
              prior.credential_version_id,
            );
            assert.ok(Object.isFrozen(version));
            assert.deepEqual(
              Object.keys(version).sort(),
              [
                "schema",
                "connection_id",
                "installation_id",
                "revision",
                "credential_version_id",
                "vault_key_id",
                "state",
              ].sort(),
            );
            assert.deepEqual(await read(version), version);
            const alternative = await db("gateway_credential_version")
              .whereNot({ id: version.credential_version_id })
              .first();
            assert.ok(
              alternative,
              "prior immutable draft credential exists in this synthetic test",
            );
            await db("gateway_connection")
              .where({ id: "nowpayments" })
              .update({ credential_version_id: alternative.id });
            await assert.rejects(read(version), /unavailable or changed/);
            await db("gateway_connection").where({ id: "nowpayments" }).update({
              credential_version_id: version.credential_version_id,
              deleted_at: db.fn.now(),
            });
            await assert.rejects(read(version), /unavailable or changed/);
            await db("gateway_connection")
              .where({ id: "nowpayments" })
              .update({ deleted_at: null });
            await assert.rejects(
              lockAdmissionConnectionVersion(db, env.PAYMENT_INSTALLATION_ID),
              /unavailable or changed/,
            );
            await assert.rejects(
              db.transaction((trx) =>
                lockAdmissionConnectionVersion(trx, "another-installation"),
              ),
              /unavailable or changed/,
            );
            await assert.rejects(
              db.transaction(async (trx) => {
                await trx.raw(
                  "set transaction isolation level repeatable read",
                );
                return lockAdmissionConnectionVersion(
                  trx,
                  env.PAYMENT_INSTALLATION_ID,
                );
              }),
              /unavailable or changed/,
            );
            for (const changed of [
              { revision: version.revision + 1 },
              { credential_version_id: "gcv_other" },
              { vault_key_id: "other-key" },
              { installation_id: "other" },
              { state: "draining" },
            ])
              await assert.rejects(
                read({ ...version, ...changed }),
                /^Error: Admission connection version unavailable or changed$/,
              );
            for (const state of [
              "configured",
              "ready",
              "disabled",
              "draining",
            ]) {
              await db("gateway_connection")
                .where({ id: "nowpayments" })
                .update({ state });
              await assert.rejects(read(version), /unavailable or changed/);
            }
            await db("gateway_connection")
              .where({ id: "nowpayments" })
              .update({ state: "enabled", revision: version.revision + 1 });
            await assert.rejects(read(version), /unavailable or changed/);
            const current = await read();
            assert.equal(current.revision, version.revision + 1);
            const holder = await db.transaction();
            try {
              await lockAdmissionConnectionVersion(
                holder,
                env.PAYMENT_INSTALLATION_ID,
                current,
              );
              await assert.rejects(
                db.transaction(async (trx) => {
                  await trx.raw("set local lock_timeout='100ms'");
                  await trx("gateway_connection")
                    .where({ id: "nowpayments" })
                    .update({ state: "disabled" });
                }),
                (error) => error.code === "55P03",
              );
              assert.equal(
                (await db("gateway_connection").first()).state,
                "enabled",
              );
              await holder.commit();
            } finally {
              if (!holder.isCompleted()) await holder.rollback();
            }
            await db("gateway_connection")
              .where({ id: "nowpayments" })
              .update({ state: "disabled" });
            await assert.rejects(read(current), /unavailable or changed/);
          } finally {
            await db("gateway_connection").where({ id: "nowpayments" }).update({
              state: prior.state,
              revision: prior.revision,
              credential_version_id: prior.credential_version_id,
              deleted_at: prior.deleted_at,
            });
          }
        },
      );
      await t.test(
        "version-aware read uses the selected vault key and refuses changes during GET",
        async () => {
          const prior = await db("gateway_connection")
            .where({ id: "nowpayments" })
            .first();
          const originalFetch = globalThis.fetch,
            originalRedis = process.env.REDIS_URL;
          const hash = (v) =>
            createHash("sha256").update(JSON.stringify(v)).digest("hex");
          const options = {
            accountHash: "a".repeat(64),
            bindingSecret: "synthetic-independent-binding-secret-000000",
            ipnCallbackUrl: "https://api.example.test/ipn",
            successUrl: "https://store.example.test/return",
            cancelUrl: "https://store.example.test/cancel",
            payCurrency: "btc",
            fiatCurrencies: ["usd"],
          };
          const session = "payses_versiontest",
            sessionKey = hash(["nowpayments", session]);
          const configurationHash = hash([
            options.ipnCallbackUrl,
            options.successUrl,
            options.cancelUrl,
            options.payCurrency,
            options.fiatCurrencies,
            "exact-finished-v1",
          ]);
          const attempt = {
            id: `gat_${sessionKey}`,
            provider: "nowpayments",
            session_key: sessionKey,
            session_id: session,
            reference: `np_${sessionKey}`,
            amount_minor: "1000",
            currency: "usd",
            pay_currency: "btc",
            account_hash: options.accountHash,
            state: "ready",
            invoice_id: "1001",
            request_hash: hash([
              options.accountHash,
              session,
              "1000",
              "usd",
              "btc",
              configurationHash,
            ]),
          };
          const ledgerMigrationDir = resolve(
            "apps/backend/.medusa/server/src/modules/payment-ledger/migrations",
          );
          const ledgerFiles = (await readdir(ledgerMigrationDir))
            .filter((name) => /^Migration[0-9]+\.js$/.test(name))
            .sort();
          assert.equal(ledgerFiles.length, 23);
          for (const file of ledgerFiles) {
            const name = file.slice(0, -3);
            await migrate(
              db,
              requireBackend(resolve(ledgerMigrationDir, file))[name],
              "up",
            );
          }
          await db("gateway_attempt").insert(attempt);
          const paymentKey = hash(["nowpayments", options.accountHash, "2001"]);
          const binding = {
            id: `gpb_${paymentKey}`,
            payment_key: paymentKey,
            attempt_id: attempt.id,
            account_hash: options.accountHash,
            payment_id: "2001",
          };
          const input = {
            data: {
              attempt_id: attempt.id,
              session_id: session,
              account_hash: options.accountHash,
              signature: createHmac("sha256", options.bindingSecret)
                .update(
                  JSON.stringify([attempt.id, session, options.accountHash]),
                )
                .digest("hex"),
            },
            session_id: session,
            amount: "10",
            currency_code: "usd",
            quote_hash: "b".repeat(64),
          };
          await db("gateway_payment_binding").insert(binding);
          const context = {
            installation_id: env.PAYMENT_INSTALLATION_ID,
            cart_id: "cart_versiontest",
            session_id: session,
            provider_id: "pp_nowpayments_synthetic",
            quote_hash: input.quote_hash,
            snapshot_hash: "c".repeat(64),
            pricing_snapshot_hash: "d".repeat(64),
            account_hash: options.accountHash,
            amount: "10",
            currency: "usd",
          };
          await db("gateway_checkout").insert({
            id: "gco_versiontest",
            cart_id: context.cart_id,
            session_id: session,
            provider_id: context.provider_id,
            snapshot_hash: context.snapshot_hash,
            pricing_snapshot_hash: context.pricing_snapshot_hash,
            state: "ready",
          });
          const ledger = {
            retrieveGatewayAttempt: async (id) => {
              const row = await db("gateway_attempt").where({ id }).first();
              if (!row) throw Error("Missing attempt");
              return row;
            },
            listGatewayPaymentBindings: async (filter) =>
              db("gateway_payment_binding")
                .where(filter)
                .whereNull("deleted_at")
                .limit(2),
          };
          const nativeScope = {
            resolve(key) {
              if (key === ContainerRegistrationKeys.PG_CONNECTION) return db;
              if (key === "paymentLedger") return ledger;
              if (key === "locking")
                return {
                  execute: async () => {
                    throw Error("Read must not dispatch invoice creation");
                  },
                };
              throw Error("Unexpected dependency");
            },
          };
          let calls = 0,
            duringRead;
          globalThis.fetch = async (url, request) => {
            calls++;
            assert.equal(url, "https://api.nowpayments.io/v1/payment/2001");
            assert.equal(request.method, "GET");
            assert.equal(
              request.headers["x-api-key"],
              "synthetic-api-key-not-live",
            );
            if (duringRead) await duringRead();
            return new Response(
              JSON.stringify({
                payment_id: "2001",
                payment_status: "finished",
                invoice_id: "1001",
                order_id: attempt.reference,
                price_amount: "10",
                price_currency: "usd",
                pay_currency: "btc",
                pay_amount: "0.00001",
                actually_paid: "0.00001",
              }),
              { status: 200, headers: { "content-type": "application/json" } },
            );
          };
          process.env.REDIS_URL = "redis://synthetic-never-connected:6379";
          try {
            await db("gateway_connection")
              .where({ id: "nowpayments" })
              .update({ state: "enabled" });
            // Even an extra caller key cannot override the selected encrypted version.
            const result = await readVersionedAdmissionSettlement(
              nativeScope,
              {
                ...options,
                apiKey: "synthetic-wrong-caller-key",
                fetch: () => {
                  throw Error(
                    "Extra caller transport must not reach the provider client",
                  );
                },
              },
              input,
              env,
            );
            assert.equal(calls, 1);
            assert.equal(result.status, "verified");
            assert.equal(
              result.evidence.connection.credential_version_id,
              prior.credential_version_id,
            );
            assert.equal(result.evidence.connection.revision, prior.revision);
            assert.equal(
              result.evidence.settlement.quote_hash,
              input.quote_hash,
            );
            assert.ok(Object.isFrozen(result.evidence));
            assert.ok(
              !JSON.stringify(result).includes("synthetic-api-key-not-live"),
            );
            const fail = /^Error: Versioned settlement read unavailable$/;
            await assert.rejects(
              readVersionedAdmissionSettlement(nativeScope, options, input, {
                ...env,
                PAYMENT_CREDENTIAL_KEYS: JSON.stringify({
                  testkey: randomBytes(32).toString("base64"),
                }),
              }),
              fail,
            );
            assert.equal(calls, 1); // no stale/environment API key fallback
            for (const state of ["configured", "disabled", "draining"]) {
              await db("gateway_connection")
                .where({ id: "nowpayments" })
                .update({ state });
              await assert.rejects(
                readVersionedAdmissionSettlement(
                  nativeScope,
                  options,
                  input,
                  env,
                ),
                fail,
              );
            }
            assert.equal(calls, 1);
            await db("gateway_connection")
              .where({ id: "nowpayments" })
              .update({ state: "enabled" });
            duringRead = () =>
              db.transaction(async (trx) => {
                await trx.raw("set local lock_timeout='250ms'");
                await trx("gateway_connection")
                  .where({ id: "nowpayments" })
                  .update({ state: "disabled", revision: prior.revision + 1 });
              });
            await assert.rejects(
              readVersionedAdmissionSettlement(
                nativeScope,
                options,
                input,
                env,
              ),
              fail,
            );
            assert.equal(calls, 2); // GET runs outside connection locks; final version recheck refuses
            await db("gateway_connection")
              .where({ id: "nowpayments" })
              .update({ state: "enabled", revision: prior.revision });
            const alternative = await db("gateway_credential_version")
              .whereNot({ id: prior.credential_version_id })
              .first();
            assert.ok(alternative);
            duringRead = () =>
              db("gateway_connection")
                .where({ id: "nowpayments" })
                .update({ credential_version_id: alternative.id });
            await assert.rejects(
              readVersionedAdmissionSettlement(
                nativeScope,
                options,
                input,
                env,
              ),
              fail,
            );
            assert.equal(calls, 3); // credential reassignment alone also refuses, even without revision increment
            await db("gateway_connection")
              .where({ id: "nowpayments" })
              .update({ credential_version_id: prior.credential_version_id });
            duringRead = undefined;
            await probeLockedRead({
              db,
              lock: lockSettlementReadForAdmission,
              context,
              mint: () =>
                readVersionedAdmissionSettlement(
                  nativeScope,
                  options,
                  input,
                  env,
                ),
            });
            const cart = {
              id: context.cart_id,
              currency_code: "usd",
              email: "synthetic@example.test",
              region_id: null,
              customer_id: null,
              sales_channel_id: null,
              locale: "en",
              total: "10",
              subtotal: "10",
              tax_total: "0",
              discount_total: "0",
              shipping_total: "0",
              shipping_address: null,
              billing_address: null,
              items: [
                {
                  title: "Synthetic admission item",
                  quantity: 1,
                  unit_price: "10",
                  tax_lines: [],
                  adjustments: [],
                },
              ],
              shipping_methods: [],
              credit_lines: [],
            };
            const reservationContext = {
              ...context,
              quote_hash: checkoutOrderQuoteHash(cart),
            };
            const read = (
              await readVersionedAdmissionSettlement(
                nativeScope,
                options,
                { ...input, quote_hash: reservationContext.quote_hash },
                env,
              )
            ).evidence;
            const reserve = () =>
              db.transaction(async (trx) => {
                await trx.raw("set local lock_timeout='2s'");
                return reserveOrderAdmission(
                  trx,
                  reservationContext,
                  cart,
                  read,
                );
              });
            await assert.rejects(
              db.transaction(async (trx) => {
                await reserveOrderAdmission(
                  trx,
                  { ...reservationContext, amount: "11" },
                  cart,
                  read,
                );
              }),
              /quote mismatch/,
            );
            assert.equal(
              Number(
                (await db("gateway_order_admission").count("* as n").first()).n,
              ),
              0,
            );
            const abort = Error("synthetic admission abort");
            await assert.rejects(
              db.transaction(async (trx) => {
                await reserveOrderAdmission(
                  trx,
                  reservationContext,
                  cart,
                  read,
                );
                throw abort;
              }),
              (e) => e === abort,
            );
            assert.equal(
              Number(
                (await db("gateway_order_admission").count("* as n").first()).n,
              ),
              0,
            );
            const races = await Promise.allSettled([reserve(), reserve()]);
            assert.equal(
              races.filter((r) => r.status === "fulfilled").length,
              1,
            );
            assert.equal(
              races.filter(
                (r) => r.status === "rejected" && r.reason.code === "23505",
              ).length,
              1,
            );
            const journal = await db("gateway_order_admission").first();
            assert.equal(journal.quote_hash, reservationContext.quote_hash);
            assert.equal(journal.state, "reserved");
            assert.equal(journal.settlement_evidence.payment_id, "2001");
            assert.equal(
              journal.credential_version_id,
              prior.credential_version_id,
            );
            assert.ok(
              !JSON.stringify(journal).includes("synthetic-api-key-not-live"),
            );
            await assert.rejects(
              db("gateway_order_admission").update({ state: "reserved" }),
              /append-only/,
            );
            await assert.rejects(
              db("gateway_order_admission").delete(),
              /append-only/,
            );
            await assert.rejects(
              db.raw("truncate gateway_order_admission cascade"),
              /append-only/,
            );
            const AdmissionMigration = requireBackend(
              "./.medusa/server/src/modules/payment-ledger/migrations/Migration20261217100100.js",
            ).Migration20261217100100;
            await assert.rejects(
              migrate(db, AdmissionMigration, "down"),
              /Cannot downgrade/,
            );
          } finally {
            globalThis.fetch = originalFetch;
            if (originalRedis === undefined) delete process.env.REDIS_URL;
            else process.env.REDIS_URL = originalRedis;
            await db("gateway_connection").where({ id: "nowpayments" }).update({
              state: prior.state,
              revision: prior.revision,
              credential_version_id: prior.credential_version_id,
              deleted_at: prior.deleted_at,
            });
          }
        },
      );
    } finally {
      if (db) await db.destroy();
      await pg.stop();
      await rm(dir, { recursive: true, force: true });
      for (const [key, value] of Object.entries(original))
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
    }
  },
);
