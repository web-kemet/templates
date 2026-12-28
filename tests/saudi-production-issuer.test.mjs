// Disposable PostgreSQL + actual pinned vendor SDK. ALL authority HTTP is injected/synthetic.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomBytes, createHash } from "node:crypto";
import { mkdtemp, mkdir, rm, readFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { createServer } from "node:net";
import EmbeddedPostgres from "embedded-postgres";
const req = createRequire(resolve("apps/backend/package.json"));
const { knex } = req("@medusajs/framework/mikro-orm/knex");
const service = req("./.medusa/server/src/lib/fiscal/production-issuer.js");
const identityLib = req(
  "./.medusa/server/src/lib/fiscal/production-identity.js",
);
const { productionInvoiceHtml } = req(
  "./.medusa/server/src/lib/fiscal/production-artifact.js",
);
const { vaultConfiguration } = req(
  "./.medusa/server/src/lib/payment-connection/vault.js",
);
const { Migration20261231010100: Migration } = req(
  "./.medusa/server/src/modules/payment-ledger/migrations/Migration20261231010100.js",
);
const fixture = createRequire(import.meta.url)(
  "./helpers/saudi-production-fixture.cjs",
);
const sdkHome = process.env.SAUDI_TEST_SDK_HOME;
const response = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
const receipt = (operation, extra = {}) => ({
  validationResults: { status: "PASS", warningMessages: [], errorMessages: [] },
  [operation === "reporting" ? "reportingStatus" : "clearanceStatus"]:
    operation === "reporting" ? "REPORTED" : "CLEARED",
  ...extra,
});
const sdkEnv = {
  SAUDI_ZATCA_SDK_HOME: sdkHome,
  SAUDI_ZATCA_SDK_VERSION: process.env.SAUDI_TEST_SDK_VERSION,
  SAUDI_ZATCA_SDK_SHA256: process.env.SAUDI_TEST_SDK_SHA256,
  SAUDI_ZATCA_JAVA: process.env.SAUDI_TEST_JAVA,
};
test("production configuration and commands reject simulation, missing pins and unchecked requests", () => {
  assert.equal(service.productionIssuerConfiguration({}), null);
  assert.throws(() =>
    service.productionIssuerConfiguration({
      SAUDI_PRODUCTION_ISSUER_ENABLED: "true",
    }),
  );
  for (const value of [
    null,
    {},
    [],
    { operation: "issue", source_id: "sod_" + "a".repeat(64) },
  ])
    assert.throws(() => service.productionIssuerCommand(value));
});
test(
  "production identity -> trusted PCSID -> durable chain -> SDK validated stamp -> one dispatch -> owned artifacts and manual exact-document reconciliation",
  {
    skip: !sdkHome
      ? "Set SAUDI_TEST_SDK_HOME, VERSION, SHA256 and JAVA for the actual SDK integration"
      : false,
    timeout: 240000,
  },
  async () => {
    await mkdir(resolve(".local"), { recursive: true });
    const dir = await mkdtemp(resolve(".local/saudi-production-test-"));
    const listener = createServer();
    await new Promise((ok) => listener.listen(0, "127.0.0.1", ok));
    const port = listener.address().port;
    await new Promise((ok) => listener.close(ok));
    const password = randomBytes(24).toString("hex"),
      pg = new EmbeddedPostgres({
        databaseDir: join(dir, "data"),
        user: "fiscal_test",
        password,
        port,
        persistent: false,
        initdbFlags: ["--locale=C", "--lc-messages=C", "--encoding=UTF8"],
        postgresFlags: ["-h", "127.0.0.1"],
        onLog() {},
        onError() {},
      });
    let db,
      started = false;
    try {
      await pg.initialise();
      await pg.start();
      started = true;
      db = knex({
        client: "pg",
        connection: `postgres://fiscal_test:${password}@127.0.0.1:${port}/postgres`,
        pool: { min: 0, max: 4 },
      });
      await db.raw(
        `create table saudi_order_document(id text primary key,installation_id text,environment text,state text,kind text,original_id text,order_id text,document jsonb);create function saudi_fiscal_connection_immutable() returns trigger language plpgsql as $$begin raise exception 'Fiscal history immutable';end$$;`,
      );
      const migration = new Migration();
      await migration.up();
      for (const q of migration.getQueries()) await db.raw(q);
      const ca = fixture.root(dir),
        env = {
          ...sdkEnv,
          SAUDI_ORDER_DOCUMENTS_ENABLED: "true",
          SAUDI_ORDER_DOCUMENTS_ENVIRONMENT: "production",
          SAUDI_ORDER_DOCUMENTS_START_AT: "2020-01-01T00:00:00.000Z",
          SAUDI_PRODUCTION_ISSUER_ENABLED: "true",
          SAUDI_PRODUCTION_SUBMISSION_ENABLED: "true",
          SAUDI_PRODUCTION_TRUSTED_ROOT_SHA256: JSON.stringify([
            ca.fingerprint,
          ]),
          PAYMENT_INSTALLATION_ID: "synthetic-production",
          PAYMENT_CREDENTIAL_ACTIVE_KEY_ID: "test",
          PAYMENT_CREDENTIAL_KEYS: JSON.stringify({
            test: randomBytes(32).toString("base64"),
          }),
        };
      const scope = { resolve: () => db },
        keyring = vaultConfiguration(env),
        actor = "user_synthetic";
      const view = () => service.readProductionIssuer(scope, env);
      const command = async (operation, details, fetcher) =>
        service.executeProductionIssuer(
          scope,
          actor,
          service.productionIssuerCommand({
            operation,
            ...details,
            revision: (await view()).revision,
            password: "synthetic-password",
            mfa_code: "",
            confirmation: "production_" + operation,
          }),
          env,
          fetcher ??
            (async () => {
              throw Error("Unexpected network");
            }),
        );
      await command("prepare", {
        key: "a".repeat(32),
        identity: fixture.identity(),
        seller: fixture.seller(),
      });
      const prepared = (await view()).identities[0];
      assert.ok(prepared.csr.includes("CERTIFICATE REQUEST"));
      assert.equal(prepared.fingerprint, null);
      assert.equal(
        (
          await command("prepare", {
            key: "a".repeat(32),
            identity: fixture.identity(),
            seller: fixture.seller(),
          })
        ).identities.length,
        1,
        "response-loss prepare replay reuses exact CSR/key",
      );
      const storedIdentity = await db("saudi_production_identity").first(),
        key = identityLib.productionPrivateKey(
          storedIdentity.sealed_key,
          {
            installation: env.PAYMENT_INSTALLATION_ID,
            version: prepared.version,
          },
          keyring,
        );
      assert.ok(!JSON.stringify(await view()).includes("sealed_key"));
      assert.ok(!JSON.stringify(storedIdentity).includes("PRIVATE KEY"));
      const token = fixture.leaf(dir, ca, prepared.csr);
      await assert.rejects(
        identityLib.validateProductionCertificate(
          token,
          [ca.pem],
          key,
          fixture.identity(),
          ["0".repeat(64)],
        ),
        /Unapproved/,
      );
      await assert.rejects(
        identityLib.validateProductionCertificate(
          token,
          [ca.pem],
          key,
          { ...fixture.identity(), vat_number: "320000000000003" },
          [ca.fingerprint],
        ),
        /does not match/,
      );
      await command("activate", {
        version: prepared.version,
        token,
        secret: "SYNTHETIC_PRODUCTION_SECRET",
        chain: [ca.pem],
      });
      assert.equal((await view()).paused, false);
      const addSource = async (
        label,
        doc = fixture.source(),
        original = null,
        environment = "production",
      ) => {
        const id = "sod_" + createHash("sha256").update(label).digest("hex");
        await db("saudi_order_document").insert({
          id,
          installation_id: env.PAYMENT_INSTALLATION_ID,
          environment,
          state:
            environment === "production"
              ? "awaiting_production_issuer"
              : "test_source_connected",
          kind: doc.kind,
          order_id: doc.order_id,
          original_id: original,
          document: JSON.stringify(doc),
        });
        return id;
      };
      const sourceId = await addSource("paid");
      await command("issue", {
        source_id: sourceId,
        invoice_type: "simplified",
        buyer: null,
      });
      const first = await db("saudi_production_invoice")
        .where({ source_id: sourceId })
        .first();
      assert.equal(first.counter, "1");
      assert.equal(first.document.gross_minor, "2200");
      assert.equal(
        first.previous_hash,
        Buffer.from(
          "5feceb66ffc86f38d952786c6d696c79c2dbc239dd4e91b46729d73a27fb57e9",
        ).toString("base64"),
      );
      await command("issue", {
        source_id: sourceId,
        invoice_type: "simplified",
        buyer: null,
      });
      assert.equal(
        Number(
          (await db("saudi_production_invoice").count("* as n").first()).n,
        ),
        1,
      );
      const file = await service.productionInvoiceDownload(
        scope,
        first.id,
        env,
      );
      assert.equal(file.xml, first.xml);
      assert.ok(file.xml.includes("<ds:SignatureValue>"));
      const html = await productionInvoiceHtml(file.xml, file.document);
      assert.ok(html.includes("data:image/png;base64,"));
      assert.ok(!html.includes("<script"));
      let posts = 0;
      const fetcher = async (url, options) => {
        posts++;
        assert.equal(
          url,
          "https://gw-fatoora.zatca.gov.sa/e-invoicing/core/invoices/reporting/single",
        );
        assert.equal(options.redirect, "error");
        const body = JSON.parse(options.body);
        assert.equal(body.uuid, first.uuid);
        assert.equal(Buffer.from(body.invoice, "base64").toString(), first.xml);
        return response(receipt("reporting"));
      };
      const results = await Promise.all([
        service.submitProductionInvoice(
          scope,
          first.id,
          actor,
          false,
          env,
          fetcher,
        ),
        service.submitProductionInvoice(
          scope,
          first.id,
          actor,
          false,
          env,
          fetcher,
        ),
      ]);
      assert.equal(posts, 1);
      assert.ok(results.some((r) => r.state === "reported"));
      await assert.rejects(
        service.submitProductionInvoice(
          scope,
          first.id,
          actor,
          true,
          env,
          fetcher,
        ),
        /Reconciliation/,
      );
      assert.equal(posts, 1);
      const secondSource = await addSource("second");
      await command("issue", {
        source_id: secondSource,
        invoice_type: "simplified",
        buyer: null,
      });
      const second = await db("saudi_production_invoice")
        .where({ source_id: secondSource })
        .first();
      assert.equal(second.counter, "2");
      assert.equal(second.previous_hash, first.invoice_hash);
      let uncertainPosts = 0;
      await service.submitProductionInvoice(
        scope,
        second.id,
        actor,
        false,
        env,
        async () => {
          uncertainPosts++;
          throw Error("synthetic response lost after authority receipt");
        },
      );
      assert.equal(
        (await view()).invoices.find((i) => i.id === second.id).state,
        "unconfirmed",
      );
      await service.submitProductionInvoice(
        scope,
        second.id,
        actor,
        false,
        env,
        async () => {
          uncertainPosts++;
          throw Error();
        },
      );
      assert.equal(
        uncertainPosts,
        1,
        "unknown outcome never automatically redispatched",
      );
      await assert.rejects(
        service.submitProductionInvoice(
          scope,
          second.id,
          actor,
          true,
          env,
          fetcher,
        ),
        /cooling down/,
      );
      const thirdSource = await addSource("aged-crashed-worker");
      await command("issue", {
        source_id: thirdSource,
        invoice_type: "simplified",
        buyer: null,
      });
      const third = await db("saudi_production_invoice")
        .where({ source_id: thirdSource })
        .first();
      await db("saudi_production_attempt").insert({
        id: "aged-attempt",
        invoice_id: third.id,
        credential_version: prepared.version,
        ordinal: 1,
        actor_id: "scheduled-worker",
        created_at: new Date(Date.now() - 360000),
      });
      let reconciles = 0;
      await command(
        "reconcile",
        { invoice_id: third.id },
        async (url, options) => {
          reconciles++;
          const body = JSON.parse(options.body);
          assert.equal(body.uuid, third.uuid);
          assert.equal(body.invoiceHash, third.invoice_hash);
          assert.equal(
            Buffer.from(body.invoice, "base64").toString(),
            third.xml,
          );
          return response(receipt("reporting"));
        },
      );
      assert.equal(reconciles, 1);
      const buyer = {
        ...fixture.seller(),
        name: "Synthetic Business Buyer",
        vat_number: "320000000000003",
      };
      const standardSource = await addSource("standard");
      await command("issue", {
        source_id: standardSource,
        invoice_type: "standard",
        buyer,
      });
      const standard = await db("saudi_production_invoice")
        .where({ source_id: standardSource })
        .first();
      await assert.rejects(
        service.productionInvoiceDownload(scope, standard.id, env),
        /not cleared/,
      );
      await command(
        "submit",
        { invoice_id: standard.id },
        async (url, options) => {
          assert.ok(url.endsWith("/clearance/single"));
          assert.equal(options.headers["Clearance-Status"], "1");
          return response(
            receipt("clearance", {
              clearedInvoice: JSON.parse(options.body).invoice,
            }),
          );
        },
      );
      assert.equal(
        (await service.productionInvoiceDownload(scope, standard.id, env)).xml,
        standard.xml,
      );
      const creditDoc = fixture.source("credit_note");
      creditDoc.original_id = standardSource;
      creditDoc.refund_id = "ref_synthetic";
      const creditSource = await addSource("credit", creditDoc, standardSource);
      await command("issue", {
        source_id: creditSource,
        invoice_type: "standard",
        buyer,
      });
      const credit = await db("saudi_production_invoice")
        .where({ source_id: creditSource })
        .first();
      assert.equal(credit.original_id, standard.id);
      assert.equal(credit.document.original_invoice_id, standard.number);
      assert.equal(credit.document.tax_minor, standard.document.tax_minor);
      const partialCreditDoc = fixture.source("credit_note");
      partialCreditDoc.original_id = sourceId;
      partialCreditDoc.refund_id = "ref_partial";
      Object.assign(partialCreditDoc, {
        gross_minor: "1100",
        net_minor: "956",
        tax_minor: "144",
      });
      Object.assign(partialCreditDoc.components[0], {
        quantity: 1,
        gross_minor: "1100",
        net_minor: "956",
        tax_minor: "144",
      });
      const partialSource = await addSource(
        "partial-credit",
        partialCreditDoc,
        sourceId,
      );
      await command("issue", {
        source_id: partialSource,
        invoice_type: "simplified",
        buyer: null,
      });
      const partialInvoice = await db("saudi_production_invoice")
        .where({ source_id: partialSource })
        .first();
      assert.equal(
        partialInvoice.document.tax_minor,
        "144",
        "SDK validates the original partial-credit tax penny rather than silently recomputing it",
      );
      // SQL ownership boundary used by both customer list and download routes.
      await db.raw(
        'create table "order"(id text primary key,customer_id text,is_draft_order boolean default false,deleted_at timestamptz null)',
      );
      await db("order").insert([
        { id: "order_synthetic", customer_id: "cus_owner" },
        { id: "order_other", customer_id: "cus_other" },
      ]);
      const downloadRoute = req(
        "./.medusa/server/src/api/store/customer-orders/[id]/invoices/[invoice]/route.js",
      );
      const listRoute = req(
        "./.medusa/server/src/api/store/customer-orders/[id]/invoices/route.js",
      );
      const priorEnv = Object.fromEntries(
        Object.keys(env).map((k) => [k, process.env[k]]),
      );
      Object.assign(process.env, env);
      const call = async (
        route,
        customer,
        orderId = "order_synthetic",
        invoice = first.id,
      ) => {
        const r = {
          statusCode: 200,
          body: null,
          setHeader() {
            return this;
          },
          status(n) {
            this.statusCode = n;
            return this;
          },
          json(b) {
            this.body = b;
            return this;
          },
          send(b) {
            this.body = b;
            return this;
          },
        };
        await route.GET(
          {
            scope,
            query: {},
            params: { id: orderId, invoice },
            auth_context: customer
              ? { actor_type: "customer", actor_id: customer }
              : null,
          },
          r,
        );
        return r;
      };
      try {
        assert.equal((await call(downloadRoute, "cus_owner")).statusCode, 200);
        assert.equal((await call(downloadRoute, "cus_other")).statusCode, 404);
        assert.equal(
          (await call(downloadRoute, "cus_owner", "order_other")).statusCode,
          404,
        );
        assert.equal((await call(downloadRoute, null)).statusCode, 401);
        assert.equal(
          (await call(listRoute, "cus_owner")).body.invoices.length,
          Number(
            (await db("saudi_production_invoice").count("* as n").first()).n,
          ) - 1,
          "uncleared standard credit is not listed as issued customer document",
        );
        assert.equal((await call(listRoute, "cus_other")).statusCode, 404);
      } finally {
        for (const [k, v] of Object.entries(priorEnv))
          if (v === undefined) delete process.env[k];
          else process.env[k] = v;
      }
      const previousCount = Number(
        (await db("saudi_production_invoice").count("* as n").first()).n,
      );
      const testSource = await addSource(
        "not-production",
        fixture.source(),
        null,
        "test",
      );
      await assert.rejects(
        command("issue", {
          source_id: testSource,
          invoice_type: "simplified",
          buyer: null,
        }),
        /production accounting/,
      );
      const malformed = fixture.source();
      malformed.gross_minor = "9999";
      const bad = await addSource("bad-amount", malformed);
      await assert.rejects(
        command("issue", {
          source_id: bad,
          invoice_type: "simplified",
          buyer: null,
        }),
      );
      assert.equal(
        Number(
          (await db("saudi_production_invoice").count("* as n").first()).n,
        ),
        previousCount,
        "failed validation consumes no number",
      );
      await service.submitProductionInvoice(
        scope,
        credit.id,
        actor,
        false,
        env,
        async () => response({}, 401),
      );
      assert.equal(
        (await view()).paused,
        true,
        "authority authentication failure pauses further issuance/submission",
      );
      assert.equal(
        (
          await service.productionInvoiceDownload(scope, first.id, {
            ...env,
            SAUDI_PRODUCTION_ISSUER_ENABLED: "false",
            SAUDI_PRODUCTION_SUBMISSION_ENABLED: "false",
            SAUDI_ZATCA_SDK_HOME: "",
          })
        ).xml,
        first.xml,
        "issued archives remain available with signing disabled and SDK removed",
      );
      assert.ok(
        (
          await service.readProductionArchive(scope, {
            PAYMENT_INSTALLATION_ID: env.PAYMENT_INSTALLATION_ID,
          })
        ).items.some((i) => i.id === first.id),
      );
      await command("resume", { version: prepared.version });
      await command("pause", { version: prepared.version });
      await assert.rejects(
        service.submitProductionInvoice(
          scope,
          credit.id,
          actor,
          false,
          env,
          fetcher,
        ),
        /paused/,
      );
      await command("resume", { version: prepared.version });
      await assert.rejects(
        db("saudi_production_invoice")
          .where({ id: first.id })
          .update({ number: "changed" }),
        /immutable/,
      );
      await assert.rejects(
        db.raw("truncate saudi_production_receipt"),
        /immutable/,
      );
      const down = new Migration();
      await down.down();
      await assert.rejects(
        db.transaction(async (trx) => {
          for (const q of down.getQueries()) await trx.raw(q);
        }),
        /history prevents downgrade/,
      );
      console.log(
        "Production fiscal integration PASS: actual SDK signing/XSD/EN/KSA/QR/signature/PIH validation; trusted CSR/PCSID, immutable numbering/hash chain, full credit linkage, one dispatch, unknown hold, explicit same-document reconciliation, standard clearance gating, printable/XML artifacts. Synthetic authority transport only.",
      );
    } finally {
      if (db) await db.destroy();
      if (started) await pg.stop();
      await rm(dir, { recursive: true, force: true });
    }
  },
);
