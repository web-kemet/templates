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
const policy = require(base + "lib/merchant-agent/policy.js");
const service = require(base + "lib/merchant-agent/service.js");
const api = require(base + "api/integrations/merchant-agent/route.js");
const { Migration20261225000100: Migration } = require(
  base + "modules/merchant-security/migrations/Migration20261225000100.js",
);
const { knex } = require("@medusajs/framework/mikro-orm/knex");
const management = require(base + "api/admin/agent-connections/route.js");
const { generateJwtToken } = require("@medusajs/framework/utils");
const { Migration20261216074650: BudgetMigration } = require(
  base + "modules/merchant-security/migrations/Migration20261216074650.js",
);

const response = () => ({
  statusCode: 200,
  body: null,
  headers: {},
  setHeader(k, v) {
    this.headers[k] = v;
  },
  status(n) {
    this.statusCode = n;
    return this;
  },
  json(b) {
    this.body = b;
    return this;
  },
});
const fails = async (fn, code) => assert.rejects(fn, (e) => e.code === code);
test("agent policy rejects excess authority, malformed inputs and unbounded copy", () => {
  const key = policy.mintToken();
  assert.match(key, /^bsa_[\w-]{43}$/);
  assert.notEqual(policy.digest(key), key);
  assert.equal(policy.bearer("Bearer " + key), key);
  for (const value of [undefined, `Basic ${key}`, `Bearer ${key}x`, [key]])
    assert.throws(() => policy.bearer(value));
  for (const changes of [
    { price: "1" },
    { title_en: "x".repeat(201) },
    { description_ar: "x".repeat(5001) },
    { title_en: "" },
    {},
  ])
    assert.throws(() =>
      policy.proposal({
        product_id: "prod_sample",
        expected_updated_at: "2026-12-09T00:00:00Z",
        changes,
      }),
    );
  assert.throws(() =>
    policy.proposal({
      product_id: "../../users",
      expected_updated_at: "bad",
      changes: { title_en: "New" },
    }),
  );
  const p = policy.productView({
    id: "prod_sample",
    title: "Native",
    metadata: {
      title_en: "Public",
      supplier_secret: "hidden",
      email: "private@example.test",
    },
    variants: [{ cost: 10 }],
    customers: ["secret"],
  });
  assert.deepEqual(Object.keys(p).sort(), [
    "copy",
    "id",
    "status",
    "title",
    "updated_at",
  ]);
  assert.deepEqual(p.copy, { title_en: "Public" });
});
test("agent API is disabled by default and rejects browser-origin or query requests", async () => {
  delete process.env.MERCHANT_AGENT_ENABLED;
  let r = response();
  await api.POST({ headers: {}, query: {}, body: {}, scope: {} }, r);
  assert.equal(r.statusCode, 503);
  r = response();
  await api.POST(
    { headers: { origin: "https://example.test" }, query: {}, scope: {} },
    r,
  );
  assert.equal(r.statusCode, 403);
  r = response();
  await api.POST({ headers: {}, query: { token: "no" }, scope: {} }, r);
  assert.equal(r.statusCode, 403);
});
test(
  "real PostgreSQL scoped keys, proposals, revocation, concurrency, quotas and bounded evidence",
  { timeout: 120000 },
  async () => {
    const dir = await mkdtemp(resolve(".local/agent-db-"));
    const port = await new Promise((ok) => {
      const s = createServer();
      s.listen(0, "127.0.0.1", () => {
        const p = s.address().port;
        s.close(() => ok(p));
      });
    });
    const password = randomBytes(24).toString("hex");
    const pg = new EmbeddedPostgres({
      databaseDir: dir,
      user: "agent_test",
      password,
      port,
      persistent: false,
      initdbFlags: ["--locale=C", "--lc-messages=C", "--encoding=UTF8"],
      postgresFlags: ["-h", "127.0.0.1"],
    });
    let db,
      started = false;
    process.env.MERCHANT_AGENT_ENABLED = "true";
    try {
      await pg.initialise();
      await pg.start();
      started = true;
      db = knex({
        client: "pg",
        connection: {
          host: "127.0.0.1",
          port,
          user: "agent_test",
          password,
          database: "postgres",
        },
        pool: { min: 0, max: 8 },
      });
      const budgetMigration = new BudgetMigration();
      await budgetMigration.up();
      for (const sql of budgetMigration.getQueries()) await db.raw(sql);
      const migration = new Migration();
      await migration.up();
      for (const sql of migration.getQueries()) await db.raw(sql);
      let reads = 0;
      const product = {
        id: "prod_sample",
        title: "Soap",
        status: "draft",
        updated_at: "2026-12-09T00:00:00.000Z",
        metadata: {
          title_en: "Soap",
          title_ar: "صابون",
          supplier_secret: "do not disclose",
        },
      };
      const original = JSON.stringify(product);
      const jwtSecret = randomBytes(32).toString("hex");
      let mfaEnabled = false;
      const scope = {
        resolve(key) {
          if (key === "configModule")
            return { projectConfig: { http: { jwtSecret } } };
          if (key === "logger")
            return { warn() {}, error() {}, info() {}, debug() {} };
          if (key === "user")
            return {
              async retrieveUser() {
                return { email: "owner@example.test" };
              },
            };
          if (key === "auth")
            return {
              async authenticate(_provider, { body }) {
                return body.password === "synthetic-password"
                  ? { success: true, authIdentity: { id: "authid_owner" } }
                  : { success: false };
              },
              async listAuthMfa() {
                return mfaEnabled ? [{ status: "enabled" }] : [];
              },
            };

          if (key === "__pg_connection__") return db;
          if (key === "product")
            return {
              async listProducts(filter, options) {
                reads++;
                assert.ok(options.take <= 20);
                assert.deepEqual(options.select, [
                  "id",
                  "title",
                  "status",
                  "updated_at",
                  "metadata",
                ]);
                return filter.id && filter.id !== product.id ? [] : [product];
              },
            };
          throw Error("Unexpected resolution " + key);
        },
      };
      process.env.MERCHANT_AUTH_SECURITY_ENABLED = "true";
      const claims = {
        actor_type: "user",
        actor_id: "user_owner",
        auth_identity_id: "authid_owner",
      };
      const jwt = generateJwtToken(claims, {
        secret: jwtSecret,
        expiresIn: "1h",
      });
      const request = (body) => ({
        scope,
        headers: { authorization: "Bearer " + jwt },
        auth_context: claims,
        body,
      });
      let managed = response();
      await management.GET(
        {
          scope,
          headers: {},
          auth_context: { actor_type: "customer", actor_id: "cus_other" },
        },
        managed,
      );
      assert.equal(managed.statusCode, 403);
      managed = response();
      await management.POST(
        request({
          operation: "create",
          name: "Desktop",
          can_propose: true,
          password: "wrong",
          mfa_code: "",
        }),
        managed,
      );
      assert.equal(managed.statusCode, 503);
      assert.equal((await db("merchant_agent_connection")).length, 0);
      await db("merchant_email_limit").update({
        last_at: new Date(Date.now() - 6000),
      });
      mfaEnabled = true;
      managed = response();
      await management.POST(
        request({
          operation: "create",
          name: "Desktop",
          can_propose: true,
          password: "synthetic-password",
          mfa_code: "",
        }),
        managed,
      );
      assert.equal(managed.statusCode, 503);
      assert.equal((await db("merchant_agent_connection")).length, 0);
      await db("merchant_email_limit").update({
        last_at: new Date(Date.now() - 6000),
      });
      mfaEnabled = false;
      managed = response();
      await management.POST(
        request({
          operation: "create",
          name: "Desktop",
          can_propose: true,
          password: "synthetic-password",
          mfa_code: "",
        }),
        managed,
      );
      assert.equal(managed.statusCode, 201);
      assert.match(managed.body.token, /^bsa_/);
      const oneTimeToken = managed.body.token;
      managed = response();
      await management.GET(request(), managed);
      assert.equal(managed.statusCode, 200);
      assert.ok(!JSON.stringify(managed.body).includes(oneTimeToken));
      assert.ok(!JSON.stringify(managed.body).includes("token_hash"));
      const read = await service.createConnection(scope, "user_owner", {
        name: "Reader",
        can_propose: false,
      });
      assert.equal(
        (await db("merchant_agent_connection").where({ id: read.id }).first())
          .token_hash,
        policy.digest(read.token),
      );
      assert.ok(
        !JSON.stringify(
          await service.readConnections(scope, "user_owner"),
        ).includes(read.token),
      );
      assert.equal(
        (await service.readConnections(scope, "user_other")).connections.length,
        0,
      );
      const call = (key, tool, args = {}) =>
        service.callAgent(scope, "Bearer " + key, { tool, arguments: args });
      const result = await call(read.token, "list_products");
      assert.equal(result.products.length, 1);
      assert.ok(!JSON.stringify(result).includes("supplier_secret"));
      const input = {
        product_id: product.id,
        expected_updated_at: product.updated_at,
        changes: { title_en: "Better soap", description_ar: "وصف مقترح" },
      };
      await fails(
        () => call(read.token, "propose_product_copy", input),
        "scope_required",
      );
      assert.equal(
        (await db("merchant_agent_connection").where({ id: read.id }).first())
          .request_count,
        2,
      );
      const edit = await service.createConnection(scope, "user_owner", {
        name: "Copy assistant",
        can_propose: true,
      });
      await fails(
        () =>
          call(edit.token, "propose_product_copy", {
            ...input,
            expected_updated_at: "2026-12-08T00:00:00Z",
          }),
        "stale_product",
      );
      await fails(
        () =>
          call(edit.token, "propose_product_copy", {
            ...input,
            changes: { status: "published" },
          }),
        "invalid_request",
      );
      await fails(
        () => call(edit.token, "get_product", { product_id: "prod_missing" }),
        "product_not_found",
      );
      await fails(() => call(edit.token, "refund_order", {}), "unknown_tool");
      const proposed = await call(edit.token, "propose_product_copy", input);
      assert.equal(proposed.product_changed, false);
      await Promise.all(
        Array.from({ length: 5 }, () =>
          call(edit.token, "propose_product_copy", input),
        ),
      );
      assert.equal((await db("merchant_agent_proposal")).length, 1);
      assert.equal(JSON.stringify(product), original);
      const stored = (await service.readConnections(scope, "user_owner"))
        .proposals[0];
      assert.equal(stored.changes.title_en, "Better soap");
      await fails(
        () => service.dismissProposal(scope, "user_other", stored.id),
        "not_found",
      );
      await service.dismissProposal(scope, "user_owner", stored.id);
      assert.equal(
        (await service.readConnections(scope, "user_owner")).proposals.length,
        0,
      );
      await fails(
        () => service.revokeConnection(scope, "user_other", edit.id),
        "not_found",
      );
      await service.revokeConnection(scope, "user_owner", edit.id);
      const before = reads;
      await fails(
        () => call(edit.token, "get_product", { product_id: product.id }),
        "invalid_agent_key",
      );
      assert.equal(reads, before);
      await db("merchant_agent_connection")
        .where({ id: read.id })
        .update({ expires_at: new Date(Date.now() - 1000) });
      await fails(() => call(read.token, "list_products"), "invalid_agent_key");
      const quota = await service.createConnection(scope, "user_owner", {
        name: "Quota",
        can_propose: false,
      });
      const responses = await Promise.allSettled(
        Array.from({ length: 35 }, () => call(quota.token, "list_products")),
      );
      assert.equal(
        responses.filter((r) => r.status === "fulfilled").length,
        30,
      );
      assert.equal(
        responses.filter(
          (r) => r.status === "rejected" && r.reason.code === "rate_limit",
        ).length,
        5,
      );
      await db("merchant_agent_connection")
        .where({ id: quota.id })
        .update({ window_at: new Date(Date.now() - 61000) });
      await call(quota.token, "list_products");
      for (let i = 0; i < 4; i++) {
        await db("merchant_agent_connection")
          .where({ id: quota.id })
          .update({ window_at: new Date(Date.now() - 61000) });
        for (let j = 0; j < 25; j++) await call(quota.token, "list_products");
      }
      assert.equal(
        (await db("merchant_agent_event").where({ connection_id: quota.id }))
          .length,
        100,
      );
      const created = await Promise.allSettled(
        Array.from({ length: 8 }, (_, i) =>
          service.createConnection(scope, "user_limit", {
            name: "Agent " + i,
            can_propose: false,
          }),
        ),
      );
      assert.equal(created.filter((r) => r.status === "fulfilled").length, 5);
      const down = new Migration();
      await down.down();
      await assert.rejects(() => db.raw(down.getQueries()[0]));
      const r = response();
      await api.POST(
        {
          scope,
          headers: { authorization: "Bearer " + quota.token },
          query: {},
          body: { tool: "list_products", arguments: {} },
        },
        r,
      );
      assert.equal(r.statusCode, 200);
      assert.equal(r.headers["Cache-Control"], "private, no-store");
    } finally {
      delete process.env.MERCHANT_AGENT_ENABLED;
      delete process.env.MERCHANT_AUTH_SECURITY_ENABLED;
      if (db) await db.destroy();
      if (started) await pg.stop();
      await rm(dir, { recursive: true, force: true });
    }
  },
);
