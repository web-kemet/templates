const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  probeMerchantRead,
} = require("../apps/backend/.medusa/server/src/lib/payment-connection/merchant-read.js");
const key = "synthetic-api-key-not-live";
const json = (data) =>
  new Response(JSON.stringify(data), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
test("probe uses one fixed read-only destination with key only in headers", async () => {
  let calls = 0;
  const result = await probeMerchantRead(key, async (url, options) => {
    calls++;
    assert.equal(url, "https://api.nowpayments.io/v1/merchant/coins");
    assert.equal(options.method, "GET");
    assert.equal(options.headers["x-api-key"], key);
    assert.equal(options.redirect, "error");
    assert.equal(options.credentials, "omit");
    assert.equal(options.cache, "no-store");
    assert.equal(options.body, undefined);
    assert.ok(options.signal instanceof AbortSignal);
    return json({
      currencies: ["btc", { code: "usdterc20" }],
      private_account_data: "discard-me",
    });
  });
  assert.equal(calls, 1);
  assert.equal(result, "merchant_read_confirmed");
});
test("empty supported response is read access only, not currency/payment readiness", async () => {
  for (const data of [[], { currencies: [] }])
    assert.equal(
      await probeMerchantRead(key, async () => json(data)),
      "merchant_read_confirmed",
    );
});
test("auth rejection versus provider failure have allowlisted outcomes without bodies", async () => {
  for (const status of [401, 403, 429, 500, 301])
    assert.equal(
      await probeMerchantRead(
        key,
        async () => new Response("sensitive provider error", { status }),
      ),
      status === 401 || status === 403
        ? "merchant_read_rejected"
        : "merchant_read_unavailable",
    );
});
test("network errors never escape or retry", async () => {
  let calls = 0;
  assert.equal(
    await probeMerchantRead(key, async () => {
      calls++;
      throw Error("sensitive secret " + key);
    }),
    "merchant_read_unavailable",
  );
  assert.equal(calls, 1);
});
test("malformed, unrelated, oversized or non-JSON replies are not accepted", async () => {
  for (const data of [
    { status: "OK" },
    { currencies: [{}] },
    { currencies: ["bad/ticker"] },
    null,
    { currencies: Array(2001).fill("btc") },
  ])
    assert.equal(
      await probeMerchantRead(key, async () => json(data)),
      "merchant_read_invalid_response",
    );
  for (const body of ["not json", " ".repeat(65537)])
    assert.equal(
      await probeMerchantRead(
        key,
        async () =>
          new Response(body, {
            headers: { "content-type": "application/json" },
          }),
      ),
      "merchant_read_invalid_response",
    );
  assert.equal(
    await probeMerchantRead(key, async () => new Response("[]")),
    "merchant_read_invalid_response",
  );
});
test("bad keys fail locally before transport", async () => {
  await assert.rejects(
    probeMerchantRead("bad", async () => {
      throw Error("must not call");
    }),
    /Invalid probe configuration/,
  );
});
