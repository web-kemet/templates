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
  const provider = new Provider({}, options);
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
  await assert.rejects(
    f.provider.initiatePayment({
      ...f.input,
      data: { ...f.input.data, iyzico_projection_signature: "0".repeat(64) },
    }),
    /projection signature/,
  );
  assert.equal(f.writes, 0);
  await assert.rejects(
    f.provider.initiatePayment({ ...f.input, amount: 23 }),
    /cart projection/,
  );
  const result = await f.provider.initiatePayment(f.input);
  assert.equal(result.id, "synthetic_token");
  assert.equal(f.writes, 1);
  assert.doesNotMatch(
    JSON.stringify(result),
    /buyer|billingAddress|shippingAddress/,
  );
});
test("iyzico auto-captured flow requires server verification and excludes provider payload", async () => {
  const f = fixture(),
    { data } = await f.provider.initiatePayment(f.input);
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
    { data } = await f.provider.initiatePayment(f.input);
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
    { data } = await f.provider.initiatePayment(f.input);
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
