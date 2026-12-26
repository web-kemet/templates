// Disposable local PostgreSQL and compiled application source only; never reads .env.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { resolve } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
const require = createRequire(
  new URL("../apps/backend/package.json", import.meta.url),
);
const { knex } = require("@medusajs/framework/mikro-orm/knex");
const {
  sandboxFiscalSnapshot,
  assertSandboxCredit,
  fiscalSnapshotDigest,
} = require("./.medusa/server/src/lib/fiscal/sandbox-snapshot.js");
const {
  reserveSandboxFiscalSnapshot,
} = require("./.medusa/server/src/lib/fiscal/sandbox-ledger.js");
const names = ["Migration20261210050027", "Migration20261210050028"];
const migrations = names.map(
  (name) =>
    require(`./.medusa/server/src/modules/zatca/migrations/${name}.js`)[name],
);
const snapshot = (net = "10000", tax = "1500", quantity = 2) => ({
  schema: 1,
  purpose: "sandbox_preparation_not_issued",
  currency: "sar",
  supplier: {
    name: "Synthetic Seller",
    address: "Synthetic address, Riyadh",
    vat_number: "300000000000003",
  },
  buyer: { name: "Synthetic Buyer", address: "Synthetic buyer address" },
  lines: [{ id: "ordli_one", quantity, net_minor: net, tax_minor: tax }],
  net_minor: net,
  tax_minor: tax,
  gross_minor: (BigInt(net) + BigInt(tax)).toString(),
});
const key = () => randomBytes(16).toString("hex");
const command = (overrides = {}) => ({
  namespace: "merchant_one",
  key: key(),
  order_id: "order_one",
  kind: "invoice",
  snapshot: snapshot(),
  ...overrides,
});
async function migrate(db, Class, direction) {
  const migration = new Class();
  await migration[direction]();
  await db.transaction(async (trx) => {
    for (const query of migration.getQueries()) await trx.raw(query);
  });
}
test("sandbox snapshots use exact minor allocations, canonical detached data and explicit non-issued SAR-only purpose", () => {
  const input = snapshot(),
    normalized = sandboxFiscalSnapshot(input);
  assert.equal(normalized.gross_minor, "11500");
  assert.equal(
    fiscalSnapshotDigest(normalized),
    fiscalSnapshotDigest(
      sandboxFiscalSnapshot(JSON.parse(JSON.stringify(input))),
    ),
  );
  input.supplier.name = "Changed";
  input.lines[0].net_minor = "1";
  assert.equal(normalized.supplier.name, "Synthetic Seller");
  assert.equal(normalized.lines[0].net_minor, "10000");
  for (const change of [
    { environment: "production" },
    { currency: "usd" },
    { purpose: "issued" },
    { gross_minor: "11499" },
    { tax_minor: 1500 },
    { net_minor: "010000" },
    { net_minor: "1e4" },
    { supplier: { ...normalized.supplier, private_key: "NO" } },
    { lines: [normalized.lines[0], normalized.lines[0]] },
    { lines: [{ ...normalized.lines[0], quantity: 0.5 }] },
  ])
    assert.throws(() => sandboxFiscalSnapshot({ ...normalized, ...change }));
  assert.throws(() =>
    sandboxFiscalSnapshot({
      ...normalized,
      lines: Array(101).fill(normalized.lines[0]),
    }),
  );
  const original = sandboxFiscalSnapshot(snapshot("999999999999998", "1", 1));
  assert.equal(original.gross_minor, "999999999999999");
});
test("credits cannot cross buyer/supplier identity, unknown lines, quantities or original paid tax/net allocations", () => {
  const original = sandboxFiscalSnapshot(snapshot());
  const half = sandboxFiscalSnapshot(snapshot("5000", "750", 1));
  assert.doesNotThrow(() => assertSandboxCredit(original, [half], half));
  assert.throws(() => assertSandboxCredit(original, [half, half], half));
  assert.throws(() =>
    assertSandboxCredit(
      original,
      [],
      sandboxFiscalSnapshot(snapshot("10001", "1500", 1)),
    ),
  );
  assert.throws(() =>
    assertSandboxCredit(
      original,
      [],
      sandboxFiscalSnapshot(snapshot("10000", "1501", 1)),
    ),
  );
  for (const changed of [
    { ...half, supplier: { ...half.supplier, name: "Other seller" } },
    { ...half, buyer: undefined },
    { ...half, lines: [{ ...half.lines[0], id: "unknown" }] },
  ])
    assert.throws(() => assertSandboxCredit(original, [], changed));
});
test(
  "sandbox fiscal ledger: additive migration, concurrent idempotency/numbering, immutable history, credit caps and rollback",
  { timeout: 90000 },
  async () => {
    await mkdir(resolve(".local"), { recursive: true, mode: 0o700 });
    const dir = await mkdtemp(resolve(".local/fiscal-sandbox-"));
    const listener = createServer();
    await new Promise((ok) => listener.listen(0, "127.0.0.1", ok));
    const port = listener.address().port;
    await new Promise((ok) => listener.close(ok));
    const password = randomBytes(24).toString("hex");
    const pg = new EmbeddedPostgres({
      databaseDir: resolve(dir, "data"),
      user: "fiscal_test",
      password,
      port,
      persistent: true,
      initdbFlags: ["--locale=C", "--lc-messages=C", "--encoding=UTF8"],
      postgresFlags: ["-h", "127.0.0.1"],
      onLog() {},
      onError() {},
    });
    let db;
    try {
      await pg.initialise();
      await pg.start();
      db = knex({
        client: "pg",
        connection: {
          host: "127.0.0.1",
          port,
          user: "fiscal_test",
          password,
          database: "postgres",
        },
        pool: { min: 0, max: 8 },
      });
      await migrate(db, migrations[0], "up");
      await db("zatca_invoice").insert({
        id: "legacy_draft",
        order_id: "order_legacy",
        document_kind: "invoice",
        snapshot: JSON.stringify({ untouched: true }),
      });
      await migrate(db, migrations[1], "up");
      assert.deepEqual(
        (await db("zatca_invoice").where({ id: "legacy_draft" }).first())
          .snapshot,
        { untouched: true },
      );
      // Empty additive downgrade/reinstall retains pre-existing scaffold records.
      await migrate(db, migrations[1], "down");
      await migrate(db, migrations[1], "up");
      for (const invalid of [
        { namespace: 123 },
        { environment: "production" },
        { original_id: "zf_" + "0".repeat(32) },
        { kind: "debit_note" },
      ])
        await assert.rejects(
          reserveSandboxFiscalSnapshot(db, command(invalid)),
          /Invalid/,
        );
      const input = command();
      const concurrent = await Promise.all(
        Array.from({ length: 6 }, () =>
          reserveSandboxFiscalSnapshot(db, input),
        ),
      );
      assert.equal(new Set(concurrent.map((row) => row.id)).size, 1);
      assert.equal(concurrent.filter((row) => row.created).length, 1);
      const original = concurrent[0];
      assert.equal(original.number, 1);
      await assert.rejects(
        reserveSandboxFiscalSnapshot(db, {
          ...input,
          snapshot: snapshot("9000", "1350"),
        }),
        /changed/,
      );
      await assert.rejects(
        reserveSandboxFiscalSnapshot(db, command()),
        /already reserved/,
      );
      const others = await Promise.all(
        Array.from({ length: 5 }, (_, index) =>
          reserveSandboxFiscalSnapshot(
            db,
            command({ order_id: "order_extra" + index }),
          ),
        ),
      );
      assert.deepEqual(
        others.map((row) => row.number).sort((a, b) => a - b),
        [2, 3, 4, 5, 6],
      );
      const credit = () =>
        command({
          kind: "credit_note",
          original_id: original.id,
          snapshot: snapshot("6000", "900", 1),
        });
      const results = await Promise.allSettled([
        reserveSandboxFiscalSnapshot(db, credit()),
        reserveSandboxFiscalSnapshot(db, credit()),
      ]);
      assert.equal(
        results.filter((row) => row.status === "fulfilled").length,
        1,
      );
      assert.equal(
        results.filter((row) => row.status === "rejected").length,
        1,
      );
      const remainder = command({
        kind: "credit_note",
        original_id: original.id,
        snapshot: snapshot("4000", "600", 1),
      });
      const finalCredit = await reserveSandboxFiscalSnapshot(db, remainder);
      assert.equal(finalCredit.number, 8);
      assert.equal(
        (await reserveSandboxFiscalSnapshot(db, remainder)).created,
        false,
      );
      await assert.rejects(reserveSandboxFiscalSnapshot(db, credit()));
      await assert.rejects(
        reserveSandboxFiscalSnapshot(
          db,
          command({
            namespace: "other_merchant",
            kind: "credit_note",
            original_id: original.id,
          }),
        ),
        /unavailable/,
      );
      await assert.rejects(
        reserveSandboxFiscalSnapshot(
          db,
          command({
            order_id: "order_wrong",
            kind: "credit_note",
            original_id: original.id,
          }),
        ),
        /unavailable/,
      );
      assert.equal(
        (
          await db("zatca_sandbox_counter")
            .where({ namespace: "merchant_one" })
            .first()
        ).last_number,
        8,
      );
      await db.raw(`create function fiscal_test_insert_failure() returns trigger language plpgsql as $$ begin
      if NEW.order_id='order_failure' then raise exception 'Synthetic post-reservation insert failure'; end if; return NEW; end $$;
      create trigger fiscal_test_insert_failure before insert on zatca_invoice for each row execute function fiscal_test_insert_failure()`);
      await assert.rejects(
        reserveSandboxFiscalSnapshot(
          db,
          command({ order_id: "order_failure" }),
        ),
        /post-reservation/,
      );
      assert.equal(
        (
          await db("zatca_sandbox_counter")
            .where({ namespace: "merchant_one" })
            .first()
        ).last_number,
        8,
      );
      await db.raw(
        "drop trigger fiscal_test_insert_failure on zatca_invoice; drop function fiscal_test_insert_failure()",
      );
      assert.equal(
        (
          await reserveSandboxFiscalSnapshot(
            db,
            command({ order_id: "order_afterfailure" }),
          )
        ).number,
        9,
      );
      for (const mutation of [
        { snapshot: JSON.stringify(snapshot("1", "0", 1)) },
        { status: "accepted" },
        { environment: "production" },
        { deleted_at: new Date() },
        { sandbox_number: null },
      ])
        await assert.rejects(
          db("zatca_invoice").where({ id: original.id }).update(mutation),
          /immutable/,
        );
      await assert.rejects(
        db("zatca_invoice").where({ id: original.id }).del(),
        /immutable/,
      );
      await assert.rejects(
        db.raw("truncate zatca_invoice cascade"),
        /truncated/,
      );
      await assert.rejects(
        db("zatca_sandbox_counter")
          .where({ namespace: "merchant_one" })
          .update({ last_number: 1 }),
        /advance/,
      );
      await assert.rejects(db("zatca_sandbox_counter").del(), /removed/);
      await assert.rejects(migrate(db, migrations[1], "down"), /history/);
      const finalRow = await db("zatca_invoice")
        .where({ id: original.id })
        .first();
      assert.deepEqual(finalRow.snapshot, snapshot());
      assert.equal(finalRow.status, "draft");
      assert.equal(finalRow.authority_reference, null);
      assert.equal(
        (
          await db("zatca_invoice")
            .whereNotNull("sandbox_number")
            .count("* as n")
            .first()
        ).n,
        "9",
      );
      const connection = db.client.config.connection;
      await db.destroy();
      db = null;
      await pg.stop();
      await pg.start();
      db = knex({ client: "pg", connection, pool: { min: 0, max: 5 } });
      const restarted = await reserveSandboxFiscalSnapshot(db, input);
      assert.equal(restarted.id, original.id);
      assert.equal(restarted.number, 1);
      assert.equal(restarted.created, false);
      assert.equal(
        (
          await reserveSandboxFiscalSnapshot(
            db,
            command({ order_id: "order_afterrestart" }),
          )
        ).number,
        10,
      );
    } finally {
      if (db) await db.destroy();
      await pg.stop();
      await rm(dir, { recursive: true, force: true });
    }
  },
);
