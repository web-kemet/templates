// Fresh disposable PostgreSQL cluster only. Never loads .env, uses DATABASE_URL, or contacts provider.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { randomBytes } from "node:crypto";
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
const migrations = [
  "Migration20261216112528",
  "Migration20261216120942",
  "Migration20261216122713",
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
          assert.equal((await readConnectionDraft(scope)).revision, 0);
          await assert.rejects(disableConnectionDraft(scope, "user_owner", 0));
          assert.equal((await db("gateway_connection")).length, 0); // ensure insert rolled back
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
