// Synthetic credentials, disposable local PostgreSQL, injected fetch only; no .env reads.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { mkdir, mkdtemp, writeFile, rm } from "node:fs/promises";
import { resolve, join } from "node:path";
import { execFileSync } from "node:child_process";
import EmbeddedPostgres from "embedded-postgres";
const req = createRequire(
  new URL("../apps/backend/package.json", import.meta.url),
);
const { knex } = req("@medusajs/framework/mikro-orm/knex");
const {
  reserveZatcaSimulationIdentity: reserve,
  retireZatcaSimulationIdentity: retire,
} = req("./.medusa/server/src/lib/fiscal/zatca-identity-repository.js");
const { openZatcaSimulationPrivateKey, openZatcaIdentityField } = req(
  "./.medusa/server/src/lib/fiscal/zatca-identity-vault.js",
);
const {
  enrollZatcaSimulationIdentity: enroll,
  readZatcaSimulationEnrollment: read,
} = req("./.medusa/server/src/lib/fiscal/zatca-simulation-enrollment.js");
const migrations = [
  "Migration20261210050027",
  "Migration20261210050028",
  "Migration20261210050030",
  "Migration20261210050031",
].map((n) => req(`./.medusa/server/src/modules/zatca/migrations/${n}.js`)[n]);
async function migrate(db, Class, direction) {
  const m = new Class();
  await m[direction]();
  await db.transaction(async (trx) => {
    for (const q of m.getQueries()) await trx.raw(q);
  });
}
const identity = {
  common_name: "Synthetic EGS",
  organization: "Synthetic Seller",
  organizational_unit: "Branch",
  serial_number: "1-Bubbles|2-1.0|3-synthetic",
  vat_number: "300000000000003",
  invoice_type: "1100",
  registered_address: "Synthetic Riyadh",
  business_category: "Retail",
};
const secret = "SYNTHETIC_PRIVATE_ENROLLMENT_SECRET";
const response = (body, status = 201, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
test(
  "simulation enrollment durably dispatches once, binds/encrypts issued credentials, rejects unsafe outcomes and retires secrets",
  { timeout: 90000 },
  async () => {
    await mkdir(resolve(".local"), { recursive: true, mode: 0o700 });
    const dir = await mkdtemp(resolve(".local/zatca-enrollment-"));
    const listener = createServer();
    await new Promise((ok) => listener.listen(0, "127.0.0.1", ok));
    const port = listener.address().port;
    await new Promise((ok) => listener.close(ok));
    const password = randomBytes(24).toString("hex");
    const pg = new EmbeddedPostgres({
      databaseDir: resolve(dir, "data"),
      user: "enrollment_test",
      password,
      port,
      persistent: true,
      initdbFlags: ["--locale=C", "--lc-messages=C", "--encoding=UTF8"],
      postgresFlags: ["-h", "127.0.0.1"],
      onLog() {},
      onError() {},
    });
    let db;
    const ring = {
      installation: "synthetic_installation",
      active: "one",
      keys: new Map([["one", randomBytes(32)]]),
    };
    try {
      await pg.initialise();
      await pg.start();
      const connection = {
        host: "127.0.0.1",
        port,
        user: "enrollment_test",
        password,
        database: "postgres",
      };
      db = knex({ client: "pg", connection, pool: { min: 0, max: 8 } });
      for (const Class of migrations) await migrate(db, Class, "up");
      await migrate(db, migrations[3], "down");
      await migrate(db, migrations[3], "up");
      async function fresh() {
        const saved = await reserve(
          db,
          {
            installation: ring.installation,
            key: randomBytes(16).toString("hex"),
            identity,
          },
          ring,
        );
        return {
          installation: ring.installation,
          version: saved.version,
          otp: "864209",
        };
      }
      async function issuedBody(command) {
        const row = await db("zatca_simulation_identity")
          .where({ version: command.version })
          .first();
        const key = openZatcaSimulationPrivateKey(
          row.sealed_private_key,
          { installation: command.installation, version: command.version },
          ring,
        );
        const path = join(dir, "synthetic-key.pem");
        let der;
        try {
          await writeFile(path, key.export({ type: "pkcs8", format: "pem" }), {
            mode: 0o600,
          });
          der = execFileSync(
            "openssl",
            [
              "req",
              "-new",
              "-x509",
              "-key",
              path,
              "-subj",
              "/CN=Synthetic",
              "-days",
              "1",
              "-outform",
              "DER",
              "-addext",
              "basicConstraints=critical,CA:FALSE",
            ],
            { stdio: ["ignore", "pipe", "pipe"] },
          );
        } finally {
          await rm(path, { force: true });
        }
        return {
          requestID: "12345678901234567890",
          dispositionMessage: "ISSUED",
          binarySecurityToken: der.toString("base64"),
          secret,
          errors: [],
        };
      }
      const command = await fresh(),
        body = await issuedBody(command);
      let calls = 0;
      assert.equal(
        (await read(db, command.installation, command.version, ring)).state,
        "not_started",
      );
      const send = async (url, options) => {
        calls++;
        assert.equal(
          url,
          "https://gw-fatoora.zatca.gov.sa/e-invoicing/simulation/compliance",
        );
        assert.equal(options.redirect, "error");
        assert.equal(options.credentials, "omit");
        assert.equal(options.headers.OTP, command.otp);
        assert.equal(options.headers["Accept-Version"], "V2");
        assert.equal(options.headers.Authorization, undefined);
        assert.equal(
          Buffer.from(JSON.parse(options.body).csr, "base64").toString(),
          (
            await db("zatca_simulation_identity")
              .where({ version: command.version })
              .first()
          ).csr_pem,
        );
        assert.equal(
          (
            await db("zatca_simulation_enrollment")
              .where({ version: command.version })
              .first()
          ).state,
          "dispatching",
        );
        return response(body);
      };
      const results = await Promise.all(
        Array.from({ length: 4 }, () => enroll(db, command, ring, send)),
      );
      assert.equal(calls, 1);
      assert.equal(
        results.some((r) => r.state === "issued_pending_validation"),
        true,
      );
      const result = await read(
        db,
        command.installation,
        command.version,
        ring,
      );
      assert.equal(result.submission_ready, false);
      assert.equal(result.issuer_trust_verified, false);
      assert.equal(result.merchant_identity_verified, false);
      assert.equal(result.automatic_retry_allowed, false);
      assert.doesNotMatch(
        JSON.stringify(results),
        new RegExp(secret + "|123456|binarySecurityToken|BEGIN"),
      );
      const saved = await db("zatca_simulation_enrollment")
        .where({ version: command.version })
        .first();
      assert.equal(saved.request_id, body.requestID);
      assert.equal(JSON.stringify(saved).includes(secret), false);
      assert.equal(
        JSON.stringify(saved).includes(body.binarySecurityToken),
        false,
      );
      assert.equal(JSON.stringify(saved).includes(command.otp), false);
      const ctx = {
        installation: command.installation,
        version: command.version,
      };
      assert.equal(
        openZatcaIdentityField(
          saved.sealed_secret,
          { ...ctx, field: "secret" },
          ring,
        ),
        secret,
      );
      assert.equal(
        openZatcaIdentityField(
          saved.sealed_token,
          { ...ctx, field: "binary_security_token" },
          ring,
        ),
        body.binarySecurityToken,
      );
      const never = async () => {
        assert.fail("must never redispatch");
      };
      await enroll(db, { ...command, otp: "654321" }, ring, never);
      await assert.rejects(
        enroll(db, { ...command, environment: "production" }, ring, never),
        /Invalid/,
      );
      await assert.rejects(
        enroll(db, { ...command, otp: "bad" }, ring, never),
        /Invalid/,
      );
      await assert.rejects(
        enroll(db, { ...command, installation: "other" }, ring, never),
        /Invalid/,
      );
      await assert.rejects(
        db("zatca_simulation_enrollment")
          .where({ version: command.version })
          .update({ state: "dispatching" }),
        /replayed/,
      );
      await assert.rejects(
        db("zatca_simulation_enrollment")
          .where({ version: command.version })
          .del(),
        /removed/,
      );
      await assert.rejects(
        db.raw("truncate zatca_simulation_enrollment"),
        /removed/,
      );
      await assert.rejects(migrate(db, migrations[3], "down"), /history/);
      const { fixture } = createRequire(import.meta.url)(
        "./helpers/saudi-unsigned-fixture.cjs",
      );
      const { saudiUnsignedSnapshot } = req(
        "./.medusa/server/src/lib/fiscal/saudi-snapshot-preparation.js",
      );
      const { reserveSandboxFiscalSnapshot } = req(
        "./.medusa/server/src/lib/fiscal/sandbox-ledger.js",
      );
      const { prepareSignedSaudiSandboxDocument: prepareSigned } = req(
        "./.medusa/server/src/lib/fiscal/saudi-signed-snapshot.js",
      );
      const detailed = fixture();
      detailed.seller.name = identity.organization;
      detailed.seller.vat_number = identity.vat_number;
      const reservation = await reserveSandboxFiscalSnapshot(db, {
        namespace: ring.installation,
        key: randomBytes(16).toString("hex"),
        order_id: "order_signedfixture",
        kind: "invoice",
        snapshot: saudiUnsignedSnapshot(detailed),
      });
      detailed.id = reservation.id;
      const signedCommand = {
        namespace: ring.installation,
        document_id: reservation.id,
        credential_version: command.version,
        document: detailed,
        signing_time: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
      };
      const signed = await prepareSigned(db, signedCommand, ring);
      assert.equal(signed.submission_ready, false);
      assert.equal(signed.binding.snapshot_digest, reservation.digest);
      assert.equal(signed.binding.credential_version, command.version);
      assert.equal(signed.binding.artifact_persisted, false);
      assert.equal(
        (await db("zatca_invoice").where({ id: reservation.id }).first())
          .status,
        "draft",
      );
      await assert.rejects(
        prepareSigned(
          db,
          { ...signedCommand, namespace: "wrong_installation" },
          ring,
        ),
        /Invalid/,
      );
      const wrongSeller = structuredClone(detailed);
      wrongSeller.seller.name = "Other seller";
      await assert.rejects(
        prepareSigned(db, { ...signedCommand, document: wrongSeller }, ring),
        /signing identity/,
      );
      const wrongBuyer = structuredClone(detailed);
      wrongBuyer.buyer.name = "Other buyer";
      await assert.rejects(
        prepareSigned(db, { ...signedCommand, document: wrongBuyer }, ring),
        /differs/,
      );
      await retire(db, command.installation, command.version, ring);
      await assert.rejects(
        prepareSigned(db, signedCommand, ring),
        /identity unavailable/,
      );
      const retired = await db("zatca_simulation_enrollment")
        .where({ version: command.version })
        .first();
      assert.equal(retired.sealed_token, null);
      assert.equal(retired.sealed_secret, null);
      assert.ok(retired.credentials_retired_at);
      assert.equal(
        (await read(db, command.installation, command.version, ring))
          .identity_retired,
        true,
      );
      await assert.rejects(
        db("zatca_simulation_enrollment")
          .where({ version: command.version })
          .update({
            sealed_secret: saved.sealed_secret,
            sealed_token: saved.sealed_token,
            credentials_retired_at: null,
          }),
        /replayed/,
      );
      const unusedRetired = await fresh();
      await retire(db, unusedRetired.installation, unusedRetired.version, ring);
      await assert.rejects(enroll(db, unusedRetired, ring, never), /retired/);
      for (const [status, state] of [
        [400, "rejected"],
        [422, "rejected"],
        [401, "authentication_failed"],
        [403, "authentication_failed"],
        [500, "unconfirmed"],
        [302, "unconfirmed"],
      ]) {
        const c = await fresh();
        assert.equal(
          (
            await enroll(db, c, ring, async () =>
              response({ message: secret }, status),
            )
          ).state,
          state,
        );
        await enroll(db, c, ring, never);
      }
      for (const invalid of [
        null,
        { ...body, dispositionMessage: "FAILED" },
        { ...body, requestID: 9007199254740992 },
        { ...body, errors: ["private authority error"] },
        { ...body, secret: "bad" },
        body,
      ]) {
        // All certificates in this list belong to another key; none may become usable.
        const c = await fresh();
        assert.equal(
          (await enroll(db, c, ring, async () => response(invalid))).state,
          "unconfirmed",
        );
      }
      const malformed = await fresh();
      assert.equal(
        (
          await enroll(
            db,
            malformed,
            ring,
            async () =>
              new Response("{bad", {
                status: 200,
                headers: { "content-type": "application/json" },
              }),
          )
        ).state,
        "unconfirmed",
      );
      const oversized = await fresh();
      assert.equal(
        (
          await enroll(db, oversized, ring, async () =>
            response({ data: "x".repeat(65537) }),
          )
        ).state,
        "unconfirmed",
      );
      const lost = await fresh();
      assert.equal(
        (
          await enroll(db, lost, ring, async () => {
            throw Error(secret);
          })
        ).state,
        "unconfirmed",
      );
      const race = await fresh(),
        raceBody = await issuedBody(race);
      assert.equal(
        (
          await enroll(db, race, ring, async () => {
            await retire(db, race.installation, race.version, ring);
            return response(raceBody);
          })
        ).state,
        "unconfirmed",
      );
      assert.equal(
        (
          await db("zatca_simulation_enrollment")
            .where({ version: race.version })
            .first()
        ).sealed_secret,
        null,
      );
      const storeFailure = await fresh(),
        storeBody = await issuedBody(storeFailure);
      let acceptedCalls = 0;
      await db.raw(
        `create function enrollment_test_fail() returns trigger language plpgsql as $$ begin raise exception 'synthetic storage failure'; end $$; create trigger enrollment_test_fail before update on zatca_simulation_enrollment for each row execute function enrollment_test_fail();`,
      );
      await assert.rejects(
        enroll(db, storeFailure, ring, async () => {
          acceptedCalls++;
          return response(storeBody);
        }),
        /requires reconciliation/,
      );
      assert.equal(acceptedCalls, 1);
      await db.raw(
        "drop trigger enrollment_test_fail on zatca_simulation_enrollment; drop function enrollment_test_fail();",
      );
      assert.equal(
        (await read(db, storeFailure.installation, storeFailure.version, ring))
          .state,
        "dispatching",
      );
      await db.destroy();
      db = null;
      await pg.stop();
      await pg.start();
      db = knex({ client: "pg", connection, pool: { min: 0, max: 8 } });
      assert.equal(
        (await enroll(db, storeFailure, ring, never)).state,
        "dispatching",
      );
      assert.equal(
        (await enroll(db, lost, ring, never)).reconciliation_required,
        true,
      );
      assert.equal(
        JSON.stringify(
          await db("zatca_simulation_enrollment").select("*"),
        ).includes(secret),
        false,
      );
    } finally {
      if (db) await db.destroy();
      await pg.stop();
      await rm(dir, { recursive: true, force: true });
    }
  },
);
