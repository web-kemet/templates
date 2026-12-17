const test = require("node:test");
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const {
  IyzicoClient,
  iyzicoMinorUnits,
} = require("../apps/backend/.medusa/server/src/integrations/iyzico/client.js");
const secret = "synthetic-iyzico-secret",
  apiKey = "synthetic-iyzico-api";
const sign = (values) =>
  createHmac("sha256", secret).update(values.join(":")).digest("hex");
const address = {
  contactName: "Synthetic Customer",
  city: "Istanbul",
  country: "Turkey",
  address: "Synthetic address",
};
const input = () => ({
  reference: "payses_synthetic",
  basketId: "cart_synthetic",
  amount: "22.00",
  currency: "TRY",
  buyer: {
    id: "cus_synthetic",
    name: "Synthetic",
    surname: "Customer",
    email: "synthetic@example.invalid",
    identityNumber: "11111111111",
    registrationAddress: "Synthetic address",
    city: "Istanbul",
    country: "Turkey",
    ip: "192.0.2.1",
  },
  billingAddress: address,
  shippingAddress: address,
  items: [
    {
      id: "item_synthetic",
      name: "Synthetic item",
      category1: "Synthetic",
      itemType: "PHYSICAL",
      price: "22.00",
    },
  ],
});
const binding = {
  token: "token_synthetic",
  reference: "payses_synthetic",
  basket_id: "cart_synthetic",
  amount_minor: "2200",
  currency: "TRY",
};
const initialized = () => ({
  status: "success",
  conversationId: binding.reference,
  token: binding.token,
  paymentPageUrl: "https://sandbox-cpp.iyzipay.com/?token=token_synthetic",
  checkoutFormContent: "<script>private script</script>",
  signature: sign([binding.reference, binding.token]),
});
function settled(patch = {}) {
  const result = {
    status: "success",
    paymentStatus: "SUCCESS",
    paymentId: "12345",
    currency: "TRY",
    basketId: binding.basket_id,
    conversationId: binding.reference,
    paidPrice: 22,
    price: 22,
    token: binding.token,
    fraudStatus: 1,
    ...patch,
  };
  return {
    ...result,
    signature: sign([
      result.paymentStatus,
      result.paymentId,
      result.currency,
      result.basketId,
      result.conversationId,
      result.paidPrice,
      result.price,
      result.token,
    ]),
  };
}
function fixture(reply) {
  const calls = [];
  const client = new IyzicoClient({
    apiKey,
    secretKey: secret,
    environment: "test",
    callbackUrl: "https://store.example.invalid/iyzico-return",
    fetch: async (url, request) => {
      calls.push({ url, request });
      const nonce = request.headers["x-iyzi-rnd"],
        path = new URL(url).pathname;
      const expected = createHmac("sha256", secret)
        .update(nonce + path + request.body)
        .digest("hex");
      assert.equal(
        Buffer.from(
          request.headers.Authorization.slice(8),
          "base64",
        ).toString(),
        `apiKey:${apiKey}&randomKey:${nonce}&signature:${expected}`,
      );
      assert.equal(request.redirect, "error");
      assert.equal(request.cache, "no-store");
      assert.ok(request.signal instanceof AbortSignal);
      if (reply instanceof Error) throw reply;
      return reply instanceof Response
        ? reply
        : new Response(
            JSON.stringify(typeof reply === "function" ? reply() : reply),
            { status: 200 },
          );
    },
  });
  return { client, calls };
}
test("iyzico Checkout Form signs exact bytes and returns only hosted checkout projection", async () => {
  const { client, calls } = fixture(initialized);
  const request = input();
  request.callbackUrl = "https://attacker.invalid";
  request.paidPrice = "0.01";
  const result = await client.initialize(request);
  assert.equal(result.checkout_url, initialized().paymentPageUrl);
  assert.equal(result.amount_minor, "2200");
  const body = JSON.parse(calls[0].request.body);
  assert.equal(body.callbackUrl, "https://store.example.invalid/iyzico-return");
  assert.equal(body.paidPrice, "22.00");
  assert.equal(body.price, "22.00");
  assert.deepEqual(body.enabledInstallments, [1]);
  assert.equal(
    calls[0].url,
    "https://sandbox-api.iyzipay.com/payment/iyzipos/checkoutform/initialize/auth/ecom",
  );
  assert.doesNotMatch(
    JSON.stringify(result),
    /script|identityNumber|email|synthetic-iyzico-secret/,
  );
});
test("iyzico amount and buyer validation fail before network without rounding or invented data", async () => {
  const { client, calls } = fixture(initialized);
  for (const amount of ["22.001", "1e2", "0", "-1", "99999999999999"]) {
    assert.throws(() => iyzicoMinorUnits(amount));
  }
  assert.equal(iyzicoMinorUnits("22.00"), 2200n);
  await assert.rejects(
    client.initialize({
      ...input(),
      items: [{ ...input().items[0], price: "21.00" }],
    }),
    /total mismatch/,
  );
  await assert.rejects(
    client.initialize({
      ...input(),
      buyer: { ...input().buyer, identityNumber: "" },
    }),
  );
  assert.equal(calls.length, 0);
});
test("iyzico retrieves server-side and verifies exact session/token/basket/currency/amount bindings", async () => {
  const { client, calls } = fixture(() => settled());
  const result = await client.retrieve(binding);
  assert.equal(result.settled, true);
  assert.equal(result.payment_id, "12345");
  assert.equal(calls.length, 1);
  assert.equal(
    calls[0].url,
    "https://sandbox-api.iyzipay.com/payment/iyzipos/checkoutform/auth/ecom/detail",
  );
  for (const patch of [
    { price: 21 },
    { paidPrice: 23 },
    { currency: "USD" },
    { basketId: "cart_other" },
    { token: "token_other" },
    { conversationId: "payses_other" },
  ])
    await assert.rejects(
      fixture(() => settled(patch)).client.retrieve(binding),
      /could not be verified/,
    );
});
test("iyzico never treats fraud review/rejection or failed payment as settled", async () => {
  for (const patch of [
    { fraudStatus: 0 },
    { fraudStatus: -1 },
    { paymentStatus: "FAILURE" },
  ])
    assert.equal(
      (await fixture(() => settled(patch)).client.retrieve(binding)).settled,
      false,
    );
});
test("iyzico rejects forged signatures, mixed-mode redirects and token substitutions", async () => {
  await assert.rejects(
    fixture({ ...initialized(), signature: "0".repeat(64) }).client.initialize(
      input(),
    ),
  );
  for (const paymentPageUrl of [
    "https://sandbox-cpp.iyzipay.com.attacker.invalid/",
    "https://cpp.iyzipay.com/",
    "http://sandbox-cpp.iyzipay.com/",
    "https://sandbox-cpp.iyzipay.com/?token=other",
    "https://user:pass@sandbox-cpp.iyzipay.com/",
  ])
    await assert.rejects(
      fixture({ ...initialized(), paymentPageUrl }).client.initialize(input()),
    );
  await assert.rejects(
    fixture({ ...settled(), signature: "0".repeat(64) }).client.retrieve(
      binding,
    ),
  );
});
test("iyzico uncertain creation is never retried and transport errors expose no upstream details", async () => {
  const f = fixture(new Error("synthetic-secret-and-private-buyer-data"));
  await assert.rejects(
    f.client.initialize(input()),
    (error) =>
      !error.message.includes("synthetic-secret-and-private-buyer-data"),
  );
  assert.equal(f.calls.length, 1);
  await assert.rejects(
    fixture(
      new Response("upstream-private-data", { status: 500 }),
    ).client.initialize(input()),
  );
  await assert.rejects(
    fixture(new Response("x".repeat(262145))).client.initialize(input()),
  );
});

const refundInput = {
  reference: "iyzrf_synthetic",
  payment_id: "12345",
  amount: "5.50",
  currency: "TRY",
  ip: "192.0.2.1",
};
function refunded(patch = {}) {
  return {
    status: "success",
    paymentId: "12345",
    conversationId: "iyzrf_synthetic",
    price: 5.5,
    currency: "TRY",
    signature: sign(["12345", "iyzrf_synthetic"]),
    ...patch,
  };
}
test("iyzico Refund V2 signs exact request bytes and verifies minimal receipt", async () => {
  const f = fixture(refunded());
  const result = await f.client.refund(refundInput);
  assert.deepEqual(result, {
    reference: "iyzrf_synthetic",
    payment_id: "12345",
    amount_minor: "550",
    currency: "TRY",
  });
  assert.equal(f.calls.length, 1);
  assert.equal(new URL(f.calls[0].url).pathname, "/v2/payment/refund");
  assert.deepEqual(JSON.parse(f.calls[0].request.body), {
    locale: "en",
    conversationId: "iyzrf_synthetic",
    paymentId: "12345",
    price: "5.50",
    currency: "TRY",
    ip: "192.0.2.1",
  });
});
test("iyzico refund rejects mismatched identity, amount, currency, signature or failure", async () => {
  for (const patch of [
    { status: "failure" },
    { paymentId: "other" },
    { conversationId: "other" },
    { price: 5.49 },
    { currency: "USD" },
    { signature: "0".repeat(64) },
  ])
    await assert.rejects(
      fixture(refunded(patch)).client.refund(refundInput),
      /could not be verified/,
    );
});
test("iyzico refund validates amounts/IP locally and never retries an uncertain write", async () => {
  for (const patch of [
    { amount: "0" },
    { amount: "5.501" },
    { ip: "spoofed" },
  ]) {
    const f = fixture(refunded());
    await assert.rejects(f.client.refund({ ...refundInput, ...patch }));
    assert.equal(f.calls.length, 0);
  }
  const f = fixture(new Error("private synthetic transport information"));
  await assert.rejects(
    f.client.refund(refundInput),
    (error) => !error.message.includes("private synthetic"),
  );
  assert.equal(f.calls.length, 1);
});
