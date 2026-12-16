// Deferred mocked lifecycle suite; requires `pnpm --filter @bubbles/backend build`.
// No network, real credentials, production database or registered provider.
const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const Provider =
  require("../apps/backend/.medusa/server/src/modules/nowpayments/service.js").default;
function fixture() {
  const options = {
    apiKey: "unit-test-only-not-live-api-key",
    accountHash: "a".repeat(64),
    bindingSecret: "unit-test-independent-binding-secret-000000",
    ipnCallbackUrl: "https://api.example.com/ipn",
    successUrl: "https://store.example.com/success",
    cancelUrl: "https://store.example.com/cancel",
    payCurrency: "btc",
    fiatCurrencies: ["usd"],
  };
  const rows = new Map();
  let invoiceCalls = 0;
  let bindings = [];
  let remote,
    readCalls = 0,
    onRead;
  const ledger = {
    createGatewayAttempts: async (v) => {
      if (rows.has(v.id)) throw new Error("duplicate");
      rows.set(v.id, { ...v });
      return v;
    },
    listGatewayAttempts: async (q) => (rows.has(q.id) ? [rows.get(q.id)] : []),
    retrieveGatewayAttempt: async (id) => {
      if (!rows.has(id)) throw new Error("missing");
      return rows.get(id);
    },
    updateGatewayAttempts: async (v) => {
      Object.assign(rows.get(v.id), v);
      return rows.get(v.id);
    },
    listGatewayPaymentBindings: async () => bindings,
  };
  // Test double only; real deployment must use the configured shared Redis provider.
  const locking = {
    execute: async (_key, work) => work(new AbortController().signal),
  };
  const oldRedis = process.env.REDIS_URL;
  process.env.REDIS_URL = "redis://unit-test-not-used:6379";
  let provider;
  try {
    provider = new Provider({ paymentLedger: ledger, locking }, options);
  } finally {
    if (oldRedis === undefined) delete process.env.REDIS_URL;
    else process.env.REDIS_URL = oldRedis;
  }
  provider.client = {
    createInvoice: async (input) => {
      invoiceCalls++;
      return {
        id: "1001",
        checkout_url: "https://nowpayments.io/payment/?iid=1001",
        reference: input.reference,
      };
    },
    payment: async () => {
      readCalls++;
      if (onRead) await onRead();
      return remote;
    },
  };
  return {
    provider,
    rows,
    options,
    get invoiceCalls() {
      return invoiceCalls;
    },
    get readCalls() {
      return readCalls;
    },
    onRead: (f) => (onRead = f),
    setBindings: (v) =>
      (bindings = v.map((b) => {
        const payment_key = createHash("sha256")
          .update(
            JSON.stringify(["nowpayments", options.accountHash, b.payment_id]),
          )
          .digest("hex");
        return {
          id: `gpb_${payment_key}`,
          payment_key,
          attempt_id: [...rows.keys()][0],
          ...b,
        };
      })),
    setRemote: (v) => (remote = v),
    async initiate(session = "payses_test", amount = 10) {
      const prior = process.env.REDIS_URL;
      process.env.REDIS_URL = "redis://unit-test-not-used:6379";
      try {
        return await provider.initiatePayment({
          amount,
          currency_code: "usd",
          data: { session_id: session },
          context: { idempotency_key: session },
        });
      } finally {
        if (prior === undefined) delete process.env.REDIS_URL;
        else process.env.REDIS_URL = prior;
      }
    },
  };
}
test("creation reuses durable invoice and rejects unsigned/cross-session authorization", async () => {
  const f = fixture();
  const first = await f.initiate();
  await f.initiate();
  assert.equal(f.invoiceCalls, 1);
  await assert.rejects(
    f.provider.authorizePayment({
      data: first.data,
      context: { idempotency_key: "payses_other" },
    }),
  );
  await assert.rejects(
    f.provider.authorizePayment({
      data: { ...first.data, signature: "0".repeat(64) },
      context: { idempotency_key: "payses_test" },
    }),
  );
  assert.equal(
    (
      await f.provider.authorizePayment({
        data: first.data,
        context: { idempotency_key: "payses_test" },
      })
    ).status,
    "requires_more",
  );
});
test("only a fresh owned single finished exact-amount payment is captured", async () => {
  const f = fixture();
  const init = await f.initiate();
  const attempt = [...f.rows.values()][0];
  f.setBindings([{ payment_id: "2001", account_hash: f.options.accountHash }]);
  const remote = {
    id: "2001",
    invoice_id: "1001",
    reference: attempt.reference,
    price_currency: "usd",
    price_amount: "10",
    pay_currency: "btc",
    status: "finished",
    pay_amount: "0.00001",
    actually_paid: "0.00001",
  };
  f.setRemote(remote);
  const input = {
    data: init.data,
    context: { idempotency_key: "payses_test" },
  };
  assert.equal((await f.provider.authorizePayment(input)).status, "captured");
  for (const status of ["confirmed", "partially_paid", "refunded", "expired"]) {
    f.setRemote({ ...remote, status });
    assert.notEqual(
      (await f.provider.authorizePayment(input)).status,
      "captured",
    );
  }
  f.setRemote({ ...remote, actually_paid: "0.000009999999999999" });
  assert.notEqual(
    (await f.provider.authorizePayment(input)).status,
    "captured",
  );
  f.setRemote({ ...remote, reference: "wrong" });
  await assert.rejects(f.provider.authorizePayment(input));
  f.setRemote(remote);
  f.setBindings([
    { payment_id: "2001", account_hash: f.options.accountHash },
    { payment_id: "2002", account_hash: f.options.accountHash },
  ]);
  await assert.rejects(f.provider.authorizePayment(input));
});
test("unsupported mutations and native webhook cannot pretend to succeed", async () => {
  const f = fixture();
  for (const method of ["refundPayment", "deletePayment", "cancelPayment"])
    await assert.rejects(f.provider[method]({}));
  assert.equal(
    (await f.provider.getWebhookActionAndData({})).action,
    "not_supported",
  );
  assert.equal(f.invoiceCalls, 0);
});

async function settledFixture() {
  const f = fixture(),
    init = await f.initiate(),
    attempt = [...f.rows.values()][0];
  f.setBindings([{ payment_id: "2001", account_hash: f.options.accountHash }]);
  const remote = {
    id: "2001",
    invoice_id: "1001",
    reference: attempt.reference,
    price_currency: "usd",
    price_amount: "10",
    pay_currency: "btc",
    status: "finished",
    pay_amount: "0.00001",
    actually_paid: "0.00001",
  };
  f.setRemote(remote);
  return {
    ...f,
    original: f,
    init,
    attempt,
    remote,
    input: {
      data: init.data,
      session_id: "payses_test",
      amount: "10.00",
      currency_code: "usd",
      quote_hash: "b".repeat(64),
    },
  };
}
test("admission settlement evidence comes from a fresh owned read and exposes no signed/session secret material", async () => {
  const f = await settledFixture(),
    result = await f.provider.verifySettlementForAdmission(f.input);
  assert.equal(result.status, "verified");
  assert.equal(f.original.readCalls, 1);
  assert.ok(Object.isFrozen(result.evidence));
  assert.deepEqual(
    Object.keys(result.evidence).sort(),
    [
      "schema",
      "policy",
      "quote_hash",
      "account_hash",
      "attempt_id",
      "request_hash",
      "session_id",
      "invoice_id",
      "payment_id",
      "reference",
      "currency",
      "amount_minor",
      "pay_currency",
      "pay_amount",
      "actually_paid",
      "read_started_at",
      "verified_at",
    ].sort(),
  );
  assert.equal(result.evidence.amount_minor, "1000");
  assert.equal(result.evidence.quote_hash, f.input.quote_hash);
  assert.ok(result.evidence.verified_at >= result.evidence.read_started_at);
  const json = JSON.stringify(result);
  for (const secret of [
    f.options.apiKey,
    f.options.bindingSecret,
    f.init.data.signature,
  ])
    assert.ok(!json.includes(secret));
  const ordinary = await f.provider.authorizePayment({
    data: f.init.data,
    context: { idempotency_key: "payses_test" },
  });
  assert.deepEqual(Object.keys(ordinary).sort(), ["data", "status"]);
  assert.ok(!("evidence" in ordinary.data));
  assert.equal(f.original.readCalls, 2);
});
test("callbacks and cached evidence cannot substitute for another fresh payment read", async () => {
  const f = await settledFixture();
  const first = await f.provider.verifySettlementForAdmission(f.input);
  assert.equal(first.status, "verified");
  f.setRemote({ ...f.remote, status: "refunded" });
  const next = await f.provider.verifySettlementForAdmission({
    ...f.input,
    data: { ...f.input.data, status: "captured", evidence: first.evidence },
  });
  assert.deepEqual(next, { status: "review", evidence: null });
  assert.equal(f.original.readCalls, 2);
  f.setBindings([]);
  assert.deepEqual(await f.provider.verifySettlementForAdmission(f.input), {
    status: "pending",
    evidence: null,
  });
  assert.equal(f.original.readCalls, 2);
});
test("wrong quote/session/fiat context rejects before any provider request", async () => {
  const f = await settledFixture();
  for (const delta of [
    { session_id: "payses_other" },
    { amount: "10.01" },
    { amount: "10.001" },
    { amount: "0" },
    { currency_code: "sar" },
    { currency_code: "USD" },
    { quote_hash: "invalid" },
  ])
    await assert.rejects(
      f.provider.verifySettlementForAdmission({ ...f.input, ...delta }),
    );
  assert.equal(f.original.readCalls, 0);
});
test("owned request configuration and durable identity tampering fail before provider GET", async () => {
  const changes = [
    (a) => (a.request_hash = "0".repeat(64)),
    (a) => (a.amount_minor = "1001"),
    (a) => (a.reference = "wrong"),
    (a) => (a.session_key = "0".repeat(64)),
    (a) => (a.deleted_at = new Date()),
    (a) => (a.id = "gat_" + "0".repeat(64)),
  ];
  for (const change of changes) {
    const f = await settledFixture();
    change(f.attempt);
    await assert.rejects(f.provider.verifySettlementForAdmission(f.input));
    assert.equal(f.original.readCalls, 0);
  }
  const f = await settledFixture();
  f.options.successUrl = "https://other.example.test/success";
  await assert.rejects(
    f.provider.verifySettlementForAdmission(f.input),
    /configuration mismatch/,
  );
  assert.equal(f.original.readCalls, 0);
});
test("malformed or reassigned binding evidence is not a trusted first payment", async () => {
  for (const delta of [
    { attempt_id: "gat_" + "0".repeat(64) },
    { payment_key: "0".repeat(64) },
    { id: "gpb_wrong" },
    { deleted_at: new Date() },
  ]) {
    const f = await settledFixture();
    f.setBindings([
      { payment_id: "2001", account_hash: f.options.accountHash, ...delta },
    ]);
    await assert.rejects(
      f.provider.verifySettlementForAdmission(f.input),
      /binding identity mismatch/,
    );
    assert.equal(f.original.readCalls, 0);
  }
});
test("provider read cannot outlive a change to local reconciliation state or payment binding", async () => {
  const mutations = [
    (f) => (f.attempt.state = "needs_review"),
    (f) => (f.attempt.invoice_id = "9999"),
    (f) => f.setBindings([]),
    (f) =>
      f.setBindings([
        { payment_id: "2002", account_hash: f.options.accountHash },
      ]),
  ];
  for (const mutate of mutations) {
    const f = await settledFixture();
    f.onRead(() => mutate(f));
    await assert.rejects(
      f.provider.verifySettlementForAdmission(f.input),
      /(changed during provider read|ownership\/configuration mismatch)/,
    );
    assert.equal(f.original.readCalls, 1);
  }
});
test("nonfinal, wrong-price, partial, overpaid and failed reads never issue admission evidence", async () => {
  const f = await settledFixture();
  for (const status of [
    "waiting",
    "confirmed",
    "partially_paid",
    "failed",
    "expired",
    "refunded",
  ]) {
    f.setRemote({ ...f.remote, status });
    const result = await f.provider.verifySettlementForAdmission(f.input);
    assert.equal(result.evidence, null);
    assert.notEqual(result.status, "verified");
  }
  for (const actually_paid of ["0.000009", "0.00002"]) {
    f.setRemote({ ...f.remote, actually_paid });
    assert.equal(
      (await f.provider.verifySettlementForAdmission(f.input)).evidence,
      null,
    );
  }
  for (const delta of [
    { price_amount: "10.01" },
    { invoice_id: "9999" },
    { reference: "wrong" },
    { pay_currency: "eth" },
    { id: "2002" },
  ]) {
    f.setRemote({ ...f.remote, ...delta });
    await assert.rejects(f.provider.verifySettlementForAdmission(f.input));
  }
  f.onRead(() => {
    throw Error("synthetic transport failure");
  });
  await assert.rejects(
    f.provider.verifySettlementForAdmission(f.input),
    /synthetic transport failure/,
  );
});
test("clock reversal or an expired local read window rejects rather than minting fresh evidence", async () => {
  for (const step of [-1, 31000]) {
    const f = await settledFixture(),
      original = Date.now;
    let now = 100000;
    Date.now = () => {
      const value = now;
      now += step;
      return value;
    };
    try {
      await assert.rejects(
        f.provider.verifySettlementForAdmission(f.input),
        /freshness window exceeded/,
      );
    } finally {
      Date.now = original;
    }
  }
});

test("framework BigNumber/raw provider amounts remain exact without sub-cent rounding", async () => {
  const { createRequire } = require("node:module");
  const { resolve } = require("node:path");
  const backend = createRequire(
    resolve(__dirname, "../apps/backend/package.json"),
  );
  const { BigNumber } = backend("@medusajs/framework/utils");
  for (const amount of [
    { value: "10.00", precision: 20 },
    new BigNumber("10.00"),
  ]) {
    const f = fixture();
    await f.initiate("payses_test", amount);
    assert.equal([...f.rows.values()][0].amount_minor, "1000");
  }
  for (const amount of [
    { value: "10.000000000000000000001", precision: 30 },
    new BigNumber("10.000000000000000000001"),
  ]) {
    const f = fixture();
    await assert.rejects(
      f.initiate("payses_test", amount),
      /positive exact minor-unit/,
    );
    assert.equal(f.invoiceCalls, 0);
  }
});
