import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer } from "node:net";
import { randomBytes } from "node:crypto";
import EmbeddedPostgres from "embedded-postgres";
const require = createRequire(
  new URL("../apps/backend/package.json", import.meta.url),
);
const { knex } = require("@medusajs/framework/mikro-orm/knex");
const { ContainerRegistrationKeys } = require("@medusajs/framework/utils");
const {
  Migration20261219100100: Migration,
} = require("./.medusa/server/src/modules/payment-ledger/migrations/Migration20261219100100.js");
const {
  orderOperationCommand,
  orderOperationsInstalled,
} = require("./.medusa/server/src/lib/order-operations/policy.js");
const {
  readOrderOperations,
  requestOrderOperation,
} = require("./.medusa/server/src/lib/order-operations/service.js");
const command = {
  kind: "refund",
  command_id: "a".repeat(32),
  revision: "b".repeat(64),
  confirmation: "request_review_only_no_execution",
  password: "synthetic",
  mfa_code: "",
};
test("intake policy rejects production and authority injection", () => {
  assert.equal(orderOperationsInstalled({}), false);
  assert.equal(
    orderOperationsInstalled({
      MERCHANT_ORDER_OPERATIONS_ENABLED: "true",
      MERCHANT_TEST_CHECKOUT_ENABLED: "true",
      PAYMENT_CHECKOUT_STAGE: "production",
    }),
    false,
  );
  assert.equal(orderOperationCommand(command).kind, "refund");
  for (const patch of [
    { amount: 1 },
    { provider: "stripe" },
    { account: "alternate" },
    { kind: "capture" },
    { confirmation: "confirm_original_order_operation" },
    { command_id: "invalid" },
    { revision: "bad" },
    { mfa_code: "abc" },
    { password: "" },
  ])
    assert.throws(() => orderOperationCommand({ ...command, ...patch }));
});
test(
  "review intake atomicity, duplicate commands, lost response and immutable evidence on PostgreSQL",
  { timeout: 90000 },
  async () => {
    await mkdir(resolve(".local"), { recursive: true });
    const dir = await mkdtemp(resolve(".local/order-intake-"));
    const server = createServer();
    await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
    const port = server.address().port;
    await new Promise((ok) => server.close(ok));
    const password = randomBytes(24).toString("hex");
    const pg = new EmbeddedPostgres({
      databaseDir: resolve(dir, "data"),
      user: "intake_test",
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
    const old = { ...process.env };
    try {
      await pg.initialise();
      await pg.start();
      started = true;
      db = knex({
        client: "pg",
        connection: {
          host: "127.0.0.1",
          port,
          user: "intake_test",
          password,
          database: "postgres",
        },
        pool: { min: 0, max: 5 },
      });
      // Minimal table contract only; full native lifecycle is deliberately NOT claimed.
      await db.raw(
        `create table gateway_admission_accounting(order_id text primary key,admission_id text,completed_at timestamptz default now());create table "order"(id text primary key,display_id integer,currency_code text);create function gateway_assert_admission_accounting(target text) returns void language plpgsql as $$ begin if target='invalid' then raise exception 'Invalid accounting';end if;end $$;`,
      );
      const migration = new Migration();
      await migration.up();
      for (const sql of migration.getQueries()) await db.raw(sql);
      const {
        Migration20261219110100: DispatchMigration,
      } = require("./.medusa/server/src/modules/payment-ledger/migrations/Migration20261219110100.js");
      const dm = new DispatchMigration();
      await dm.up();
      for (const sql of dm.getQueries()) await db.raw(sql);
      const {
        Migration20261219200100: DeliveryMigration,
      } = require("./.medusa/server/src/modules/payment-ledger/migrations/Migration20261219200100.js");
      const deliveryMigration = new DeliveryMigration();
      await deliveryMigration.up();
      for (const sql of deliveryMigration.getQueries()) await db.raw(sql);
      const {
        Migration20261219210100: PartialMigration,
      } = require("./.medusa/server/src/modules/payment-ledger/migrations/Migration20261219210100.js");
      const partialMigration = new PartialMigration();
      await partialMigration.up();
      for (const sql of partialMigration.getQueries()) await db.raw(sql);
      await db.raw(
        "create table merchant_order_refund(id text primary key,order_id text not null)",
      );
      const {
        Migration20261219220100: ReviewMigration,
      } = require("./.medusa/server/src/modules/payment-ledger/migrations/Migration20261219220100.js");
      const reviewMigration = new ReviewMigration();
      await reviewMigration.up();
      for (const sql of reviewMigration.getQueries()) await db.raw(sql);
      process.env.MERCHANT_ORDER_OPERATIONS_ENABLED = "true";
      process.env.MERCHANT_TEST_CHECKOUT_ENABLED = "true";
      process.env.PAYMENT_CHECKOUT_STAGE = "isolated-staging";
      const scope = {
        resolve(key) {
          assert.equal(key, ContainerRegistrationKeys.PG_CONNECTION);
          return db;
        },
      };
      await db("gateway_admission_accounting").insert([
        { order_id: "order_paid", admission_id: "valid" },
        { order_id: "order_bad", admission_id: "invalid" },
      ]);
      await db("order").insert([
        { id: "order_paid", display_id: 1, currency_code: "usd" },
        { id: "order_bad", display_id: 2, currency_code: "usd" },
      ]);
      const initial = await readOrderOperations(scope);
      assert.equal(initial.execution_enabled, false);
      const revision = initial.orders.find(
        (o) => o.order_id === "order_paid",
      ).revision;
      const c = { kind: "refund", command_id: "a".repeat(32), revision };
      const results = await Promise.all(
        Array.from({ length: 5 }, () =>
          requestOrderOperation(scope, "user_owner", "order_paid", c),
        ),
      );
      assert.equal(results.filter((r) => !r.replay).length, 1);
      assert.equal(
        await db("merchant_order_operation")
          .count("* as n")
          .first()
          .then((r) => Number(r.n)),
        1,
      );
      assert.equal(results[0].operation.state, "review_required");
      assert.equal(results[0].execution_enabled, false);
      // Simulates losing the committed response: fresh scope, same command, no extra effect.
      assert.equal(
        (
          await requestOrderOperation(
            { resolve: scope.resolve },
            "user_owner",
            "order_paid",
            c,
          )
        ).replay,
        true,
      );
      await assert.rejects(
        () =>
          requestOrderOperation(scope, "user_owner", "order_paid", {
            ...c,
            kind: "fulfill",
          }),
        /conflict/,
      );
      await assert.rejects(
        () =>
          requestOrderOperation(scope, "user_owner", "order_paid", {
            ...c,
            command_id: "c".repeat(32),
          }),
        /Reload/,
      );
      const refreshed = (await readOrderOperations(scope)).orders.find(
        (o) => o.order_id === "order_paid",
      );
      assert.equal(refreshed.payment_state, "paid");
      assert.equal(refreshed.lifecycle_state, "review_required");
      await assert.rejects(
        () =>
          requestOrderOperation(scope, "user_owner", "order_paid", {
            ...c,
            command_id: "c".repeat(32),
            revision: refreshed.revision,
          }),
        /already requires review/,
      );
      for (const mutate of [
        () => db("merchant_order_operation").update({ state: "succeeded" }),
        () => db("merchant_order_operation").del(),
        () => db.raw("truncate merchant_order_operation"),
      ])
        await assert.rejects(mutate);
      const bad = initial.orders.find((o) => o.order_id === "order_bad");
      await assert.rejects(
        () =>
          requestOrderOperation(scope, "user_owner", "order_bad", {
            ...c,
            revision: bad.revision,
          }),
        /Invalid accounting/,
      );
      assert.equal(
        (await db("merchant_order_operation").where({ order_id: "order_bad" }))
          .length,
        0,
      );
      // No fake success after a transaction fails before commit.
      const down = new Migration();
      await down.down();
      await assert.rejects(
        () =>
          db.transaction(async (trx) => {
            for (const sql of down.getQueries()) await trx.raw(sql);
          }),
        /history exists/,
      );
      // Minimal-contract defensive financial barrier. Native fixture covers actual review/dispatch semantics.
      process.env.MERCHANT_ORDER_REVIEW_ENABLED = "true";
      await db("merchant_order_review_install").insert({ version: 1 });
      const {
        readOrderReviews,
        decideOrderReview,
      } = require("./.medusa/server/src/lib/order-operations/reviews.js");
      const review = (await readOrderReviews(scope)).orders.find(
        (o) => o.id === "order_paid",
      ).reviews[0];
      const decision = {
        command_id: "f".repeat(32),
        revision: review.revision,
        confirmation: "record_review_decision_no_execution",
        password: "synthetic",
        mfa_code: "",
        decision: "withdraw",
        reason: "request_withdrawn",
      };
      await db("merchant_order_refund").insert({
        id: "pending_original_financial_command",
        order_id: "order_paid",
      });
      await assert.rejects(
        decideOrderReview(scope, "user_owner", review.id, decision),
        /reconciliation/,
      );
      assert.equal(
        await db("merchant_order_review_event")
          .count("* as n")
          .first()
          .then((r) => Number(r.n)),
        0,
      );
      process.env.PAYMENT_CHECKOUT_STAGE = "production";
      await assert.rejects(() => readOrderOperations(scope), /unavailable/);
    } finally {
      for (const key of Object.keys(process.env))
        if (!(key in old)) delete process.env[key];
      Object.assign(process.env, old);
      if (db) await db.destroy();
      if (started) await pg.stop();
      await rm(dir, { recursive: true, force: true });
    }
  },
);
test("HTTP endpoints fail closed without authenticated owner and never reflect credentials", async () => {
  const {
    GET,
  } = require("./.medusa/server/src/api/admin/merchant-order-operations/route.js");
  const {
    POST,
  } = require("./.medusa/server/src/api/admin/merchant-order-operations/[id]/route.js");
  function response() {
    return {
      statusCode: 200,
      headers: {},
      payload: null,
      setHeader(k, v) {
        this.headers[k] = v;
      },
      status(n) {
        this.statusCode = n;
        return this;
      },
      json(p) {
        this.payload = p;
        return this;
      },
    };
  }
  for (const [handler, expected] of [
    [GET, 403],
    [POST, 409],
    [
      require("./.medusa/server/src/api/admin/merchant-order-reviews/route.js")
        .GET,
      403,
    ],
    [
      require("./.medusa/server/src/api/admin/merchant-order-reviews/[id]/decision/route.js")
        .POST,
      409,
    ],
  ]) {
    const res = response();
    await handler(
      {
        headers: {},
        query: {},
        body: command,
        params: { id: "order_paid" },
        scope: {
          resolve() {
            throw Error("must not resolve a provider");
          },
        },
      },
      res,
    );
    assert.equal(res.statusCode, expected);
    assert.equal(res.headers["Cache-Control"], "private, no-store");
    assert.equal(JSON.stringify(res.payload).includes("synthetic"), false);
  }
});
test("manual dispatch requires separate explicit shipment confirmation and rejects account/stock input", () => {
  const {
    manualDispatchCommand,
  } = require("./.medusa/server/src/lib/order-operations/policy.js");
  const c = {
    command_id: "d".repeat(32),
    revision: "a".repeat(64),
    confirmation: "confirm_full_order_manually_shipped",
    password: "synthetic",
    mfa_code: "",
  };
  assert.equal(manualDispatchCommand(c).command_id, c.command_id);
  for (const patch of [
    { confirmation: "request_review_only_no_execution" },
    { kind: "fulfill" },
    { location_id: "sloc_alternate" },
    { provider_id: "stripe" },
    { quantity: 2 },
  ])
    assert.throws(() => manualDispatchCommand({ ...c, ...patch }));
});
test("manual dispatch HTTP fails closed without owner credentials", async () => {
  const {
    POST,
  } = require("./.medusa/server/src/api/admin/merchant-order-operations/[id]/dispatch/route.js");
  const res = {
    code: 200,
    payload: null,
    setHeader() {},
    status(code) {
      this.code = code;
      return this;
    },
    json(value) {
      this.payload = value;
      return this;
    },
  };
  await POST(
    {
      headers: {},
      body: {},
      params: { id: "order_paid" },
      scope: {
        resolve() {
          throw Error("must not execute");
        },
      },
    },
    res,
  );
  assert.equal(res.code, 409);
});

test("manual delivery policy requires exact owner confirmation and rejects money/stock overrides", () => {
  const {
    deliveryCommand,
  } = require("./.medusa/server/src/lib/order-operations/policy.js");
  const valid = {
    command_id: "c".repeat(32),
    revision: "d".repeat(64),
    password: "synthetic",
    mfa_code: "",
    confirmation: "confirm_full_order_received_by_customer",
  };
  assert.equal(deliveryCommand(valid).command_id, valid.command_id);
  for (const patch of [
    { amount: "1" },
    { quantity: 1 },
    { delivered_at: "2020-01-01" },
    { confirmation: "shipped" },
    { password: "" },
    { revision: "bad" },
    { command_id: "bad" },
    { mfa_code: "abcd" },
  ])
    assert.throws(() => deliveryCommand({ ...valid, ...patch }));
});

test("selected shipment policy rejects authority injection, ambiguous quantities and duplicate lines", () => {
  const {
    partialDispatchCommand: parse,
  } = require("./.medusa/server/src/lib/order-operations/policy.js");
  const valid = {
    command_id: "c".repeat(32),
    revision: "d".repeat(64),
    password: "synthetic",
    mfa_code: "",
    confirmation: "confirm_selected_items_manually_shipped",
    items: [{ line_item_id: "ordli_fixture", quantity: 1 }],
  };
  assert.equal(parse(valid).items[0].quantity, 1);
  for (const patch of [
    { items: [] },
    { items: Array(101).fill(valid.items[0]) },
    { items: [valid.items[0], valid.items[0]] },
    { items: [{ line_item_id: "ordli_fixture", quantity: "1" }] },
    { items: [{ line_item_id: "ordli_fixture", quantity: 0 }] },
    { items: [{ line_item_id: "ordli_fixture", quantity: 1.5 }] },
    { items: [{ line_item_id: "ordli_fixture", quantity: 1000001 }] },
    {
      items: [
        {
          line_item_id: "ordli_fixture",
          quantity: 1,
          location_id: "sloc_other",
        },
      ],
    },
    { location_id: "sloc_other" },
    { amount: 1 },
    { provider: "stripe" },
    { password: "" },
    { confirmation: "confirm_full_order_manually_shipped" },
  ])
    assert.throws(() => parse({ ...valid, ...patch }));
});

test("review decisions reject financial authority, forged outcomes, mismatched reasons and missing confirmation", () => {
  const {
    reviewDecisionCommand: parse,
  } = require("./.medusa/server/src/lib/order-operations/policy.js");
  const valid = {
    command_id: "a".repeat(32),
    revision: "b".repeat(64),
    password: "synthetic",
    mfa_code: "",
    decision: "withdraw",
    reason: "request_withdrawn",
    confirmation: "record_review_decision_no_execution",
  };
  assert.equal(parse(valid).decision, "withdraw");
  for (const patch of [
    { decision: "succeeded" },
    { decision: "refund" },
    { reason: "provider_followup" },
    { amount: 1 },
    { provider: "stripe" },
    { reset_unknown: true },
    { confirmation: "execute" },
    { password: "" },
    { revision: "bad" },
  ])
    assert.throws(() => parse({ ...valid, ...patch }));
  assert.equal(
    parse({ ...valid, decision: "escalate", reason: "provider_followup" })
      .decision,
    "escalate",
  );
});

test("conventional shipping installation refuses nontransactions and missing native guard prerequisites before changing authority", async () => {
  const {
    installConventionalShippingGuards: install,
  } = require("./.medusa/server/src/lib/order-operations/conventional-shipping-guards.js");
  await assert.rejects(
    install({ isTransaction: false }),
    /Transaction required/,
  );
  const sql = [];
  const transaction = () => ({ first: async () => null });
  transaction.isTransaction = true;
  transaction.raw = async (command) => {
    sql.push(command);
    return { rows: [{ n: 0 }] };
  };
  await assert.rejects(
    install(transaction),
    /Active partial dispatch and full refund guards required/,
  );
  assert.ok(
    !sql.some((statement) =>
      /create (view|function)|alter table/i.test(statement),
    ),
  );
});

test("physical return projection rejects stock, money, duplicate and invalid inspection quantities", () => {
  const {
    returnCommand,
  } = require("./.medusa/server/src/lib/order-operations/policy.js");
  const body = {
    action: "request",
    request_id: "a".repeat(32),
    command_id: "b".repeat(32),
    revision: "c".repeat(64),
    password: "synthetic",
    mfa_code: "",
    confirmation: "record_physical_return_no_money_or_stock",
    items: [{ line_item_id: "ordli_test", quantity: 2 }],
  };
  assert.equal(returnCommand(body).items[0].quantity, 2);
  for (const patch of [
    { amount: 1 },
    { location_id: "loc_test" },
    { action: "refund" },
    { items: [...body.items, ...body.items] },
    { items: [{ line_item_id: "ordli_test", quantity: 0 }] },
    {
      action: "inspect",
      items: [
        { line_item_id: "ordli_test", quantity: 2, restockable: 1, damaged: 0 },
      ],
    },
    {
      action: "inspect",
      items: [
        {
          line_item_id: "ordli_test",
          quantity: 2,
          restockable: -1,
          damaged: 3,
        },
      ],
    },
  ])
    assert.throws(() => returnCommand({ ...body, ...patch }));
  assert.equal(
    returnCommand({
      ...body,
      action: "inspect",
      items: [
        { line_item_id: "ordli_test", quantity: 2, restockable: 1, damaged: 1 },
      ],
    }).action,
    "inspect",
  );
});

test("return restock commands accept only original inspection identity, never stock or money amounts", () => {
  const {
    returnRestockCommand: parse,
  } = require("./.medusa/server/src/lib/order-operations/policy.js");
  const b = {
    inspection_id: "mret_" + "a".repeat(64),
    revision: "b".repeat(64),
    command_id: "c".repeat(32),
    password: "synthetic",
    mfa_code: "",
    confirmation: "restock_inspected_restorable_units_original_point",
  };
  assert.equal(parse(b).inspection_id, b.inspection_id);
  for (const patch of [
    { quantity: 1 },
    { location_id: "loc_other" },
    { amount: 1 },
    { inspection_id: "mret_bad" },
    { confirmation: "record_physical_return_no_money_or_stock" },
    { revision: "bad" },
  ])
    assert.throws(() => parse({ ...b, ...patch }));
});

test("partial refund integer allocation conserves pennies across split commands and reserves unknown outcomes", () => {
  const {
    allocatePartialRefund: allocate,
    refundMinor,
    refundMajor,
  } = require("./.medusa/server/src/lib/order-operations/partial-refund-amounts.js");
  const base = {
    currency: "try",
    captured_minor: "1000",
    other_reserved_minor: "0",
    lines: [{ line_item_id: "ordli_a", quantity: 3, net_minor: "1000" }],
    selection: [{ line_item_id: "ordli_a", quantity: 1 }],
    prior: [],
  };
  const a = allocate(base);
  assert.equal(a.amount_minor, "333");
  const b = allocate({ ...base, prior: a.items });
  assert.equal(b.amount_minor, "333");
  const c = allocate({ ...base, prior: [...a.items, ...b.items] });
  assert.equal(c.amount_minor, "334");
  assert.equal(c.remaining_minor, "0");
  assert.equal(
    allocate({ ...base, selection: [{ line_item_id: "ordli_a", quantity: 3 }] })
      .amount_minor,
    "1000",
  );
  assert.equal(refundMajor(refundMinor("10.01")), "10.01");
  for (const v of [1, "1e2", "0.001", "-1", "NaN", "01.00", "9007199254740992"])
    assert.throws(() => refundMinor(v));
  for (const patch of [
    { currency: "btc" },
    { other_reserved_minor: "900" },
    { captured_minor: "999" },
    { selection: [{ line_item_id: "ordli_a", quantity: 4 }] },
    { selection: [...base.selection, ...base.selection] },
    { prior: [{ line_item_id: "ordli_a", quantity: 1, amount_minor: "332" }] },
    { prior: [...a.items, ...b.items, ...c.items] },
  ])
    assert.throws(() => allocate({ ...base, ...patch }));
});

test("partial refund allocation split and full totals agree across bounded deterministic cases", () => {
  const {
    allocatePartialRefund: allocate,
  } = require("./.medusa/server/src/lib/order-operations/partial-refund-amounts.js");
  for (let quantity = 1; quantity <= 25; quantity++)
    for (let total = quantity; total <= quantity + 30; total++) {
      const base = {
        currency: "usd",
        captured_minor: String(total),
        other_reserved_minor: "0",
        lines: [
          { line_item_id: "ordli_test", quantity, net_minor: String(total) },
        ],
        selection: [{ line_item_id: "ordli_test", quantity: 1 }],
        prior: [],
      };
      let sum = 0n;
      for (let i = 0; i < quantity; i++) {
        const r = allocate(base);
        sum += BigInt(r.amount_minor);
        base.prior.push(...r.items);
      }
      assert.equal(sum, BigInt(total));
    }
});

test("Stripe partial refund evidence requires exact command receipts and never trusts aggregate or external refunds", () => {
  const {
    stripePartialRefundEvidence: inspect,
  } = require("./.medusa/server/src/integrations/stripe/partial-refund-evidence.js");
  const target = { command_id: "mpfr_" + "a".repeat(64), amount_minor: 333 };
  const base = {
    payment_id: "pi_test",
    captured_minor: 1000,
    currency: "try",
    target,
    prior: [],
    payment: {
      id: "pi_test",
      livemode: false,
      currency: "try",
      amount_received: 1000,
      status: "succeeded",
    },
    refunds: { data: [], has_more: false },
  };
  assert.equal(inspect(base).state, "none");
  const refund = {
    id: "re_test",
    livemode: false,
    payment_intent: "pi_test",
    currency: "try",
    amount: 333,
    status: "succeeded",
    metadata: { merchant_partial_refund_id: target.command_id },
  };
  const found = { ...base, refunds: { data: [refund], has_more: false } };
  assert.equal(inspect(found).state, "succeeded");
  assert.equal(
    inspect({
      ...found,
      refunds: { data: [{ ...refund, status: "pending" }], has_more: false },
    }).state,
    "pending",
  );
  for (const patch of [
    { amount: 334 },
    { livemode: true },
    { currency: "usd" },
    { payment_intent: "pi_other" },
    { metadata: {} },
    { status: "failed" },
  ])
    assert.equal(
      inspect({
        ...base,
        refunds: { data: [{ ...refund, ...patch }], has_more: false },
      }).state,
      "review_required",
    );
  assert.equal(
    inspect({ ...found, refunds: { data: [refund, refund], has_more: false } })
      .state,
    "review_required",
  );
  assert.equal(
    inspect({ ...found, refunds: { data: [refund], has_more: true } }).state,
    "review_required",
  );
  assert.equal(
    inspect({
      ...base,
      prior: [{ command_id: "mpfr_" + "b".repeat(64), amount_minor: 100 }],
    }).state,
    "review_required",
  );
  assert.throws(() =>
    inspect({ ...base, target: { ...target, amount_minor: 1001 } }),
  );
  assert.throws(() => inspect({ ...base, prior: [target] }));
});

test("partial refund provider inspection uses pinned read-only Stripe requests and refuses uninstalled regional authority before network", async () => {
  const {
    MerchantStripeProvider,
  } = require("./.medusa/server/src/modules/merchant-payments/service.js");
  const provider = Object.create(MerchantStripeProvider.prototype);
  provider.gateway = "stripe";
  provider.bound = async () => ({
    data: { id: "pi_original" },
    binding: {
      pin: { amount_minor: "1000", currency: "try", environment: "test" },
      credentials: { secret_key: "synthetic-pinned-not-live" },
    },
  });
  const input = {
    data: {},
    target: { command_id: "mpfr_" + "a".repeat(64), amount_minor: 333 },
    prior: [],
  };
  const originalFetch = globalThis.fetch,
    requests = [];
  try {
    globalThis.fetch = async (url, options) => {
      requests.push({ url, options });
      assert.equal(options.method, "GET");
      assert.equal(options.redirect, "error");
      assert.equal(
        options.headers.authorization,
        "Bearer synthetic-pinned-not-live",
      );
      return Response.json(
        url.includes("/payment_intents/")
          ? {
              id: "pi_original",
              livemode: false,
              currency: "try",
              amount_received: 1000,
              status: "succeeded",
            }
          : { data: [], has_more: false },
      );
    };
    assert.equal(
      (await provider.inspectPartialOrderRefund(input)).state,
      "none",
    );
    assert.equal(requests.length, 2);
    assert.equal(
      requests[1].url,
      "https://api.stripe.com/v1/refunds?payment_intent=pi_original&limit=100",
    );
    await assert.rejects(
      provider.inspectPartialOrderRefund({
        ...input,
        target: { ...input.target, amount_minor: 1001 },
      }),
    );
    assert.equal(requests.length, 2);
    provider.gateway = "moyasar";
    const uninstalled = () => ({ first: async () => null });
    uninstalled.raw = async () => ({ rows: [{ n: 0 }] });
    provider.scope = { resolve: () => uninstalled };
    await assert.rejects(
      provider.inspectPartialOrderRefund(input),
      /authority unavailable/,
    );
    assert.equal(requests.length, 2);
    provider.gateway = "stripe";
    globalThis.fetch = async () => new Response(" ".repeat(262145));
    await assert.rejects(
      provider.inspectPartialOrderRefund(input),
      /exceeds limits/,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("executable partial refund projection never accepts browser amounts, accounts or provider selection", () => {
  const {
    partialRefundCommand: parse,
  } = require("./.medusa/server/src/lib/order-operations/policy.js");
  const b = {
    inspection_id: "mret_" + "a".repeat(64),
    revision: "b".repeat(64),
    command_id: "c".repeat(32),
    password: "synthetic",
    mfa_code: "",
    confirmation: "refund_inspected_units_original_account",
  };
  assert.equal(parse(b).inspection_id, b.inspection_id);
  assert.equal(parse(b).refund_shipping, false);
  assert.equal(parse({ ...b, refund_shipping: true }).refund_shipping, true);
  assert.throws(() => parse({ ...b, refund_shipping: "true" }));
  for (const patch of [
    { amount: 1 },
    { amount_minor: 1 },
    { currency: "usd" },
    { provider_id: "stripe" },
    { credential_version_id: "other" },
    { quantity: 1 },
    { confirmation: "read_original_provider_only" },
    { inspection_id: "bad" },
  ])
    assert.throws(() => parse({ ...b, ...patch }));
});

test("regional partial refund execution explicitly refuses live pins and multi-command attempts before network", async () => {
  const {
    MerchantMoyasarProvider,
    MerchantIyzicoProvider,
  } = require("./.medusa/server/src/modules/merchant-payments/service.js");
  for (const [Provider, gateway] of [
    [MerchantMoyasarProvider, "moyasar"],
    [MerchantIyzicoProvider, "iyzico"],
  ]) {
    const p = Object.create(Provider.prototype);
    p.gateway = gateway;
    p.scope = {
      resolve: () => {
        throw Error("unexpected database access");
      },
    };
    p.bound = async () => ({
      binding: { pin: { environment: "live", amount_minor: "2200" } },
      data: {},
    });
    const input = {
      data: {},
      target: { command_id: "mpfr_" + "a".repeat(64), amount_minor: 1100 },
      prior: [],
    };
    await assert.rejects(
      p.submitPartialOrderRefund(input),
      /original test command/,
    );
    await assert.rejects(
      p.inspectPartialOrderRefund(input),
      /original test command/,
    );
    p.bound = async () => ({
      binding: { pin: { environment: "test", amount_minor: "2200" } },
      data: {},
    });
    await assert.rejects(
      p.submitPartialOrderRefund({ ...input, prior: [input.target] }),
      /original test command/,
    );
  }
});

test("regional partial refund installer rejects unknown confirmation definitions without changing money authority", async () => {
  const {
    installRegionalPartialRefundGuards: install,
  } = require("./.medusa/server/src/lib/order-operations/regional-partial-refund-install.js");
  await assert.rejects(
    install({ isTransaction: false }),
    /Transaction required/,
  );
  const calls = [];
  const trx = (name) => ({
    first: async () =>
      name === "merchant_partial_refund_install" ? { version: 1 } : null,
  });
  trx.isTransaction = true;
  trx.raw = async (sql) => {
    calls.push(sql);
    return { rows: [{ definition: "unknown financial guard" }] };
  };
  await assert.rejects(
    install(trx),
    /Known original command confirmation guard required/,
  );
  assert.equal(
    calls.some((sql) => /create or replace|insert into/i.test(sql)),
    false,
  );
});
