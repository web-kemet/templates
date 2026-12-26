// Disposable PostgreSQL, synthetic transport/credentials only. No .env or provider calls.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { randomBytes, randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { resolve } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
const req = createRequire(
  new URL("../apps/backend/package.json", import.meta.url),
);
const { knex } = req("@medusajs/framework/mikro-orm/knex");
const { reserveSandboxFiscalSnapshot } = req(
  "./.medusa/server/src/lib/fiscal/sandbox-ledger.js",
);
const {
  reserveZatcaSimulationSubmission: reserve,
  dispatchZatcaSimulationSubmission: dispatch,
  readZatcaSimulationSubmission: read,
} = req("./.medusa/server/src/lib/fiscal/zatca-simulation-outbox.js");
const migrations = [
  "Migration20261210050027",
  "Migration20261210050028",
  "Migration20261210050029",
  "Migration20261210050030",
].map(
  (name) =>
    req(`./.medusa/server/src/modules/zatca/migrations/${name}.js`)[name],
);
const key = () => randomBytes(16).toString("hex");
const credentials = {
  binary_security_token: Buffer.from("SYNTHETIC_CSID_NOT_REAL").toString(
    "base64",
  ),
  secret: "PRIVATE_CREDENTIAL_SENTINEL",
};
const snapshot = {
  schema: 1,
  purpose: "sandbox_preparation_not_issued",
  currency: "sar",
  supplier: {
    name: "Synthetic Seller",
    address: "Synthetic address",
    vat_number: "300000000000003",
  },
  lines: [{ id: "ordli_one", quantity: 1, net_minor: "100", tax_minor: "15" }],
  net_minor: "100",
  tax_minor: "15",
  gross_minor: "115",
};
const submission = () => ({
  operation: "reporting",
  uuid: randomUUID(),
  invoice_hash: Buffer.alloc(32, 2).toString("base64"),
  invoice: Buffer.from(
    "<Invoice>synthetic opaque fixture, not signed</Invoice>",
  ).toString("base64"),
});
const reported = () =>
  new Response(
    JSON.stringify({
      validationResults: {
        status: "PASS",
        warningMessages: [],
        errorMessages: [],
      },
      reportingStatus: "REPORTED",
    }),
    { headers: { "content-type": "application/json" } },
  );
async function migrate(db, Class, direction) {
  const migration = new Class();
  await migration[direction]();
  await db.transaction(async (trx) => {
    for (const query of migration.getQueries()) await trx.raw(query);
  });
}
test(
  "simulation outbox pins request/account references, serializes dispatch, survives restart and never resends ambiguous outcomes",
  { timeout: 90000 },
  async () => {
    await mkdir(resolve(".local"), { recursive: true, mode: 0o700 });
    const dir = await mkdtemp(resolve(".local/zatca-outbox-"));
    const listener = createServer();
    await new Promise((ok) => listener.listen(0, "127.0.0.1", ok));
    const port = listener.address().port;
    await new Promise((ok) => listener.close(ok));
    const password = randomBytes(24).toString("hex");
    const pg = new EmbeddedPostgres({
      databaseDir: resolve(dir, "data"),
      user: "outbox_test",
      password,
      port,
      persistent: true,
      initdbFlags: ["--locale=C", "--lc-messages=C", "--encoding=UTF8"],
      postgresFlags: ["-h", "127.0.0.1"],
      onLog() {},
      onError() {},
    });
    const connection = {
      host: "127.0.0.1",
      port,
      user: "outbox_test",
      password,
      database: "postgres",
    };
    let db;
    try {
      await pg.initialise();
      await pg.start();
      db = knex({ client: "pg", connection, pool: { min: 0, max: 8 } });
      for (const migration of migrations) await migrate(db, migration, "up");
      await migrate(db, migrations[2], "down");
      await migrate(db, migrations[2], "up");
      let index = 0;
      const document = () =>
        reserveSandboxFiscalSnapshot(db, {
          namespace: "merchant",
          key: key(),
          order_id: "order_fixture" + ++index,
          kind: "invoice",
          snapshot,
        });
      const command = async () => ({
        namespace: "merchant",
        key: key(),
        document_id: (await document()).id,
        credential_version: "simulation_version_one",
        submission: submission(),
      });
      const first = await command();
      const staged = await Promise.all(
        Array.from({ length: 4 }, () => reserve(db, first)),
      );
      assert.equal(new Set(staged.map((row) => row.id)).size, 1);
      assert.equal(staged[0].state, "prepared");
      assert.equal(await db("zatca_simulation_attempt").first(), undefined);
      await assert.rejects(
        reserve(db, { ...first, credential_version: "version_rotated" }),
        /changed/,
      );
      await assert.rejects(
        reserve(db, { ...first, key: key() }),
        /already staged/,
      );
      await assert.rejects(
        reserve(db, { ...first, namespace: "other" }),
        /unavailable/,
      );
      const duplicateUuid = await command();
      await assert.rejects(
        reserve(db, {
          ...duplicateUuid,
          submission: {
            ...duplicateUuid.submission,
            uuid: first.submission.uuid.toUpperCase(),
          },
        }),
        /already staged/,
      );
      const compliance = await reserve(db, {
        ...first,
        key: key(),
        submission: { ...first.submission, operation: "compliance" },
      });
      assert.notEqual(compliance.id, staged[0].id);
      let calls = 0,
        resolves = 0;
      const resolveCredentials = async (version) => {
        resolves++;
        assert.equal(version, "simulation_version_one");
        return credentials;
      };
      const transport = async (url, options) => {
        calls++;
        assert.equal(
          (await read(db, "merchant", staged[0].id)).state,
          "dispatching",
        );
        assert.deepEqual(JSON.parse(options.body), {
          invoiceHash: first.submission.invoice_hash,
          uuid: first.submission.uuid,
          invoice: first.submission.invoice,
        });
        assert.ok(url.includes("/simulation/"));
        return reported();
      };
      await Promise.all(
        Array.from({ length: 4 }, () =>
          dispatch(db, "merchant", staged[0].id, resolveCredentials, transport),
        ),
      );
      assert.equal(calls, 1);
      assert.equal(resolves, 1);
      assert.equal(
        (await read(db, "merchant", staged[0].id)).state,
        "reported",
      );
      await dispatch(
        db,
        "merchant",
        staged[0].id,
        resolveCredentials,
        transport,
      );
      assert.equal(calls, 1);
      assert.equal(
        JSON.stringify(await read(db, "merchant", staged[0].id)).includes(
          "PRIVATE",
        ),
        false,
      );
      const unknown = await reserve(db, await command());
      let unknownCalls = 0;
      const broken = async () => {
        unknownCalls++;
        throw Error(credentials.secret);
      };
      const result = await dispatch(
        db,
        "merchant",
        unknown.id,
        resolveCredentials,
        broken,
      );
      assert.equal(result.state, "unconfirmed");
      assert.equal(result.reconciliation_required, true);
      await dispatch(db, "merchant", unknown.id, resolveCredentials, broken);
      assert.equal(unknownCalls, 1);
      const noCredentials = await reserve(db, await command());
      const missing = await dispatch(
        db,
        "merchant",
        noCredentials.id,
        async () => {
          throw Error(credentials.secret);
        },
        async () => {
          assert.fail("must not send");
        },
      );
      assert.equal(missing.state, "unconfirmed");
      const lostResult = await reserve(db, await command());
      await db.raw(`create function outbox_test_fail_completion() returns trigger language plpgsql as $$ begin raise exception 'Synthetic result storage failure'; end $$;
      create trigger outbox_test_fail_completion before update on zatca_simulation_attempt for each row execute function outbox_test_fail_completion()`);
      let acceptedCalls = 0;
      await assert.rejects(
        dispatch(
          db,
          "merchant",
          lostResult.id,
          resolveCredentials,
          async () => {
            acceptedCalls++;
            return reported();
          },
        ),
        /reconciliation/,
      );
      await db.raw(
        "drop trigger outbox_test_fail_completion on zatca_simulation_attempt; drop function outbox_test_fail_completion()",
      );
      assert.equal(
        (await read(db, "merchant", lostResult.id)).state,
        "dispatching",
      );
      await dispatch(
        db,
        "merchant",
        lostResult.id,
        resolveCredentials,
        async () => {
          acceptedCalls++;
          return reported();
        },
      );
      assert.equal(acceptedCalls, 1);
      const crash = await reserve(db, await command());
      await db("zatca_simulation_attempt").insert({ request_id: crash.id }); // Simulated committed intent immediately before process loss.
      await db.destroy();
      db = null;
      await pg.stop();
      await pg.start();
      db = knex({ client: "pg", connection, pool: { min: 0, max: 5 } });
      const held = await dispatch(
        db,
        "merchant",
        crash.id,
        async () => {
          assert.fail("must not resolve credentials after crash");
        },
        async () => {
          assert.fail("must not resend after crash");
        },
      );
      assert.equal(held.state, "dispatching");
      assert.equal(held.reconciliation_required, true);
      await assert.rejects(
        db("zatca_simulation_request")
          .where({ id: staged[0].id })
          .update({ credential_version: "changed" }),
        /immutable/,
      );
      await assert.rejects(
        db("zatca_simulation_request").where({ id: staged[0].id }).del(),
        /immutable/,
      );
      await assert.rejects(
        db("zatca_simulation_attempt")
          .where({ request_id: staged[0].id })
          .update({ state: "dispatching", result: null, completed_at: null }),
        /replayed/,
      );
      await assert.rejects(db("zatca_simulation_attempt").del(), /removed/);
      await assert.rejects(
        db.raw("truncate zatca_simulation_request cascade"),
        /immutable|removed/,
      );
      await assert.rejects(migrate(db, migrations[2], "down"), /history/);
      const rows = await db("zatca_simulation_attempt").select("result");
      assert.equal(JSON.stringify(rows).includes(credentials.secret), false);
      assert.equal(
        (await read(db, "merchant", staged[0].id)).state,
        "reported",
      );
      const {
        reserveZatcaSimulationIdentity: reserveIdentity,
        readZatcaSimulationIdentity: readIdentity,
        retireZatcaSimulationIdentity: retireIdentity,
      } = req("./.medusa/server/src/lib/fiscal/zatca-identity-repository.js");
      const identityRing = {
        installation: "merchant_identity",
        active: "identity_key",
        keys: new Map([["identity_key", randomBytes(32)]]),
      };
      const identityCommand = {
        installation: identityRing.installation,
        key: key(),
        identity: {
          common_name: "Synthetic EGS",
          organization: "Synthetic Seller",
          organizational_unit: "Branch",
          serial_number: "1-Bubbles|2-1.0|3-synthetic",
          vat_number: "300000000000003",
          invoice_type: "1100",
          registered_address: "Synthetic Riyadh",
          business_category: "Retail",
        },
      };
      const identities = await Promise.all(
        Array.from({ length: 4 }, () =>
          reserveIdentity(db, identityCommand, identityRing),
        ),
      );
      assert.equal(identities.filter((i) => i.created).length, 1);
      assert.equal(new Set(identities.map((i) => i.version)).size, 1);
      const identityVersion = identities[0].version;
      assert.equal(identities[0].enrollment_state, "not_enrolled");
      assert.doesNotMatch(
        JSON.stringify(identities),
        /BEGIN PRIVATE KEY|sealed_private_key/,
      );
      const savedIdentity = await db("zatca_simulation_identity")
        .where({ version: identityVersion })
        .first();
      assert.doesNotMatch(JSON.stringify(savedIdentity), /BEGIN PRIVATE KEY/);
      await assert.rejects(
        reserveIdentity(
          db,
          {
            ...identityCommand,
            identity: { ...identityCommand.identity, organization: "Other" },
          },
          identityRing,
        ),
        /command changed/,
      );
      await assert.rejects(
        readIdentity(db, "other_installation", identityVersion, identityRing),
        /Invalid/,
      );
      assert.equal(
        (
          await readIdentity(
            db,
            identityRing.installation,
            identityVersion,
            identityRing,
          )
        ).csr_pem,
        identities[0].csr_pem,
      );
      await assert.rejects(
        readIdentity(db, identityRing.installation, identityVersion, {
          ...identityRing,
          keys: new Map([["identity_key", randomBytes(32)]]),
        }),
        /vault unavailable/,
      );
      await assert.rejects(
        db("zatca_simulation_identity")
          .where({ version: identityVersion })
          .update({ csr_pem: "changed" }),
        /immutable/,
      );
      await assert.rejects(
        db("zatca_simulation_identity")
          .where({ version: identityVersion })
          .del(),
        /immutable/,
      );
      await assert.rejects(
        db.raw("truncate zatca_simulation_identity"),
        /immutable/,
      );
      await assert.rejects(migrate(db, migrations[3], "down"), /history/);
      // Restart actual PostgreSQL: the same command must not regenerate the EGS key.
      const identityConnection = db.client.config.connection;
      await db.destroy();
      db = null;
      await pg.stop();
      await pg.start();
      db = knex({
        client: "pg",
        connection: identityConnection,
        pool: { min: 0, max: 8 },
      });
      const afterRestart = await reserveIdentity(
        db,
        identityCommand,
        identityRing,
      );
      assert.equal(afterRestart.created, false);
      assert.equal(afterRestart.public_key_spki, identities[0].public_key_spki);
      await assert.rejects(
        db("zatca_simulation_identity")
          .where({ version: identityVersion })
          .update({
            sealed_private_key: null,
            retired_at: db.fn.now(),
            csr_pem: "rewrite while retiring",
          }),
        /immutable/,
      );

      assert.equal(
        (
          await retireIdentity(
            db,
            identityRing.installation,
            identityVersion,
            identityRing,
          )
        ).retired,
        true,
      );
      assert.equal(
        (
          await retireIdentity(
            db,
            identityRing.installation,
            identityVersion,
            identityRing,
          )
        ).retired,
        true,
      );
      assert.equal(
        (
          await db("zatca_simulation_identity")
            .where({ version: identityVersion })
            .first()
        ).sealed_private_key,
        null,
      );
      await assert.rejects(
        readIdentity(
          db,
          identityRing.installation,
          identityVersion,
          identityRing,
        ),
        /retired/,
      );
      await assert.rejects(
        reserveIdentity(db, identityCommand, identityRing),
        /retired/,
      );
      await assert.rejects(
        db("zatca_simulation_identity")
          .where({ version: identityVersion })
          .update({
            sealed_private_key: savedIdentity.sealed_private_key,
            retired_at: null,
          }),
        /immutable/,
      );
    } finally {
      if (db) await db.destroy();
      await pg.stop();
      await rm(dir, { recursive: true, force: true });
    }
  },
);
