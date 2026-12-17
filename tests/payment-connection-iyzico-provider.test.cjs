const test = require("node:test");
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const Provider =
  require("../apps/backend/.medusa/server/src/modules/iyzico/service.js").default;
function fixture() {
  const options = {
    apiKey: "synthetic_test_api",
    secretKey: "synthetic_test_secret",
    bindingSecret: "synthetic-independent-binding-secret-0000",
    environment: "test",
    callbackUrl: "https://api.example.test/iyzico-return",
  };
  const attempts = new Map();
  const ledger = {
    async createIyzicoCheckoutAttempts(input) {
      if (attempts.has(input.id)) throw Error("unique reservation");
      const result = { ...input, session_data: null };
      attempts.set(input.id, result);
      return result;
    },
    async retrieveIyzicoCheckoutAttempt(id) {
      if (!attempts.has(id)) throw Error("not found");
      return { ...attempts.get(id) };
    },
    async updateIyzicoCheckoutAttempts(input) {
      const result = { ...attempts.get(input.id), ...input };
      attempts.set(input.id, result);
      return result;
    },
  };
  const provider = new Provider({ paymentLedger: ledger }, options);
  let reads = 0,
    writes = 0,
    settled = true,
    fraud = 1;
  provider.client_.initialize = async (input) => {
    writes++;
    return {
      token: "synthetic_token",
      reference: input.reference,
      basket_id: input.basketId,
      amount_minor: "2200",
      currency: "TRY",
      checkout_url: "https://sandbox-cpp.iyzipay.com/?token=synthetic_token",
    };
  };
  provider.client_.retrieve = async (binding) => {
    reads++;
    return {
      ...binding,
      payment_id: "synthetic_payment",
      status: "SUCCESS",
      settled,
      fraud_status: fraud,
      card: { secret: "not persisted" },
    };
  };
  const projection = {
    reference: "payses_synthetic",
    basketId: "cart_synthetic",
    amount: "22.00",
    currency: "TRY",
    buyer: {},
    billingAddress: {},
    shippingAddress: {},
    items: [],
  };
  const input = {
    amount: 22,
    currency_code: "try",
    data: {
      session_id: projection.reference,
      iyzico_checkout: projection,
      iyzico_projection_signature: createHmac("sha256", options.bindingSecret)
        .update("iyzico-cart-projection-v1\n" + JSON.stringify(projection))
        .digest("hex"),
    },
  };
  return {
    provider,
    attempts,
    async allocate() {
      return (
        await provider.initiatePayment({
          amount: 22,
          currency_code: "try",
          data: { session_id: projection.reference },
        })
      ).data;
    },
    async ready() {
      const provisional = await this.allocate();
      return (
        await provider.updatePayment({
          ...input,
          data: { ...provisional, ...input.data },
        })
      ).data;
    },
    input,
    options,
    get reads() {
      return reads;
    },
    get writes() {
      return writes;
    },
    review() {
      settled = false;
      fraud = 0;
    },
    rejected() {
      settled = false;
      fraud = -1;
    },
  };
}
test("iyzico provider rejects live mode and requires independent binding key", () => {
  const f = fixture();
  assert.throws(() =>
    Provider.validateOptions({ ...f.options, environment: "live" }),
  );
  assert.throws(() =>
    Provider.validateOptions({
      ...f.options,
      bindingSecret: f.options.secretKey,
    }),
  );
});
test("iyzico requires signed trusted cart projection before initializing hosted payment", async () => {
  const f = fixture();
  const provisional = await f.allocate();
  assert.equal(f.writes, 0);
  assert.equal(provisional.stage, "awaiting_details");
  assert.equal(
    (await f.provider.authorizePayment({ data: provisional })).status,
    "pending",
  );
  await assert.rejects(
    f.provider.updatePayment({
      ...f.input,
      data: {
        ...provisional,
        ...f.input.data,
        iyzico_projection_signature: "0".repeat(64),
      },
    }),
    /projection signature/,
  );
  await assert.rejects(
    f.provider.updatePayment({
      ...f.input,
      amount: 23,
      data: { ...provisional, ...f.input.data },
    }),
    /reconciliation/,
  );
  const result = await f.ready();
  assert.equal(result.token, "synthetic_token");
  assert.equal(f.writes, 1);
  assert.doesNotMatch(
    JSON.stringify(result),
    /buyer|billingAddress|shippingAddress/,
  );
});
test("iyzico auto-captured flow requires server verification and excludes provider payload", async () => {
  const f = fixture(),
    data = await f.ready();
  const result = await f.provider.authorizePayment({ data });
  assert.equal(result.status, "captured");
  assert.doesNotMatch(JSON.stringify(result), /card|not persisted/);
  assert.equal(
    (await f.provider.capturePayment({ data })).data.token,
    "synthetic_token",
  );
  assert.equal(f.writes, 1);
  assert.equal(f.reads, 2);
  f.review();
  assert.equal((await f.provider.authorizePayment({ data })).status, "pending");
  await assert.rejects(f.provider.capturePayment({ data }), /not captured/);
  f.rejected();
  assert.equal((await f.provider.authorizePayment({ data })).status, "error");
});
test("iyzico session binding prevents token, amount, currency and redirect substitution", async () => {
  const f = fixture(),
    data = await f.ready();
  for (const patch of [
    { token: "other" },
    { session_id: "payses_other" },
    { amount_minor: "1" },
    { currency: "USD" },
    { checkout_url: "https://attacker.invalid" },
    { basket_id: "cart_other" },
  ])
    await assert.rejects(
      f.provider.authorizePayment({ data: { ...data, ...patch } }),
      /binding mismatch/,
    );
  assert.equal(f.reads, 0);
});
test("iyzico unsupported monetary actions fail closed without issuing writes", async () => {
  const f = fixture(),
    data = await f.ready();
  for (const method of ["cancelPayment", "deletePayment", "refundPayment"])
    await assert.rejects(f.provider[method]({ data, amount: 1 }));
  await assert.rejects(
    f.provider.updatePayment({ data, amount: 23, currency_code: "try" }),
    /reconciliation/,
  );
  assert.equal(
    (await f.provider.updatePayment({ data, amount: 22, currency_code: "try" }))
      .data.token,
    data.token,
  );
  assert.equal(f.writes, 1);
  assert.equal(
    (await f.provider.getWebhookActionAndData({ data: { status: "success" } }))
      .action,
    "not_supported",
  );
});

test("iyzico durable reservation replays ready outcomes without another initialization", async () => {
  const f = fixture(),
    first = await f.ready(),
    second = await f.ready();
  assert.deepEqual(first, second);
  assert.equal(f.writes, 1);
  assert.equal(f.attempts.size, 1);
});
test("iyzico uncertain initialization is never blindly retried", async () => {
  const f = fixture();
  let calls = 0;
  f.provider.client_.initialize = async () => {
    calls++;
    throw Error("synthetic timeout after write");
  };
  await assert.rejects(f.ready(), /timeout/);
  await assert.rejects(f.ready(), /reconciliation/);
  assert.equal(calls, 1);
  assert.equal([...f.attempts.values()][0].state, "creating");
});
test("iyzico concurrent initialization admits only one external write", async () => {
  const f = fixture();
  const results = await Promise.allSettled([f.ready(), f.ready()]);
  assert.equal(f.writes, 1);
  assert.ok(results.some((r) => r.status === "fulfilled"));
});

test("iyzico ready-ledger persistence failure leaves a blocked durable reservation", async () => {
  const f = fixture();
  f.provider.ledger_.updateIyzicoCheckoutAttempts = async () => {
    throw Error("synthetic persistence failure");
  };
  await assert.rejects(f.ready(), /persistence failure/);
  assert.equal(f.writes, 1);
  await assert.rejects(f.ready(), /reconciliation/);
  assert.equal(f.writes, 1);
});
test("iyzico changed authenticated request cannot reuse an earlier reserved form", async () => {
  const f = fixture();
  await f.ready();
  f.input.data.iyzico_checkout.buyer = { identityNumber: "22222222222" };
  f.input.data.iyzico_projection_signature = createHmac(
    "sha256",
    f.options.bindingSecret,
  )
    .update(
      "iyzico-cart-projection-v1\n" +
        JSON.stringify(f.input.data.iyzico_checkout),
    )
    .digest("hex");
  await assert.rejects(f.ready(), /reconciliation/);
  assert.equal(f.writes, 1);
});
