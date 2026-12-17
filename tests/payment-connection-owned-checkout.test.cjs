const test = require("node:test");
const assert = require("node:assert/strict");
const base = "../apps/backend/.medusa/server/src/";
const { handleOwnedCheckoutHttp } = require(
  base + "lib/checkout-persistence/owned-checkout-http.js",
);
function response() {
  return {
    headers: {},
    code: 200,
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.code = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}
const scope = {
  resolve() {
    throw Error("must not resolve checkout dependencies");
  },
};
test("all native ownership/completion/status entry points and aliases remain release-closed", async () => {
  for (const route of [
    "native-owner",
    "native-complete",
    "native-status",
    "complete",
    "status",
  ]) {
    const res = response();
    await require(base + `api/store/nowpayments/${route}/route.js`).POST(
      { scope },
      res,
    );
    assert.equal(res.code, 503);
    assert.deepEqual(res.body, { status: "disabled" });
    assert.equal(res.headers["Cache-Control"], "private, no-store");
  }
  await require(base + "jobs/native-checkout-preparation.js").default(scope);
});
test("bridge, capability and strict body validation precede dependencies and configuration", async () => {
  const previous = process.env.NOWPAYMENTS_CHECKOUT_BRIDGE_SECRET;
  process.env.NOWPAYMENTS_CHECKOUT_BRIDGE_SECRET =
    "synthetic-test-bridge-secret-at-least-32-chars";
  try {
    const validHeaders = {
      "x-checkout-bridge": process.env.NOWPAYMENTS_CHECKOUT_BRIDGE_SECRET,
      "x-checkout-owner": "a".repeat(64),
    };
    for (const [headers, body, code] of [
      [{}, { cart_id: "cart_test" }, 403],
      [
        { "x-checkout-bridge": "wrong", "x-checkout-owner": "a".repeat(64) },
        { cart_id: "cart_test" },
        403,
      ],
      [
        { "x-checkout-bridge": validHeaders["x-checkout-bridge"] },
        { cart_id: "cart_test" },
        403,
      ],
      [
        {
          ...validHeaders,
          "x-checkout-owner": ["a".repeat(64), "b".repeat(64)],
        },
        { cart_id: "cart_test" },
        403,
      ],
      [validHeaders, { cart_id: "cart_test", customer_id: "cus_victim" }, 400],
      [validHeaders, { cart_id: "cart_test", amount: 1 }, 400],
      [validHeaders, { cart_id: "cart_test", order_id: "order_victim" }, 400],
      [validHeaders, { cart_id: "../cart_test" }, 400],
      [validHeaders, ["cart_test"], 400],
    ]) {
      const res = response();
      await handleOwnedCheckoutHttp({ scope, headers, body }, res, "submit", {
        enabled: true,
        env: {},
      });
      assert.equal(res.code, code);
      assert.deepEqual(res.body, { status: "unavailable" });
    }
  } finally {
    if (previous === undefined)
      delete process.env.NOWPAYMENTS_CHECKOUT_BRIDGE_SECRET;
    else process.env.NOWPAYMENTS_CHECKOUT_BRIDGE_SECRET = previous;
  }
});
