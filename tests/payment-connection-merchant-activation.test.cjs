const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  merchantSelectionCommand,
} = require("../apps/backend/.medusa/server/src/lib/payment-connection/merchant-selection-command.js");
const {
  probeConventionalAccount,
} = require("../apps/backend/.medusa/server/src/lib/payment-connection/merchant-probe.js");
const {
  merchantAmountMinor,
  merchantCheckoutInstallation,
} = require("../apps/backend/.medusa/server/src/lib/payment-connection/merchant-checkout.js");
test("selection commands require strict owner stepup fields and explicit sandbox confirmation", () => {
  const valid = {
    operation: "enable",
    gateway: "stripe",
    draft_revision: 1,
    revision: 0,
    confirmation: "enable_test_checkout",
    password: "synthetic",
    mfa_code: "",
  };
  assert.equal(merchantSelectionCommand(valid).operation, "enable");
  assert.equal(
    merchantSelectionCommand({
      ...valid,
      operation: "rotate",
      confirmation: "rotate_test_checkout_credentials",
    }).operation,
    "rotate",
  );
  for (const confirmation of [
    "enable_test_checkout",
    "rotate_live_checkout_credentials",
    "yes",
  ])
    assert.throws(() =>
      merchantSelectionCommand({ ...valid, operation: "rotate", confirmation }),
    );

  for (const patch of [
    { gateway: "nowpayments" },
    { gateway: "__proto__" },
    { operation: "live" },
    { revision: "0" },
    { confirmation: "yes" },
    { draft_revision: 0 },
    { actor_id: "user_attacker" },
    { password: "" },
    { environment: "live" },
  ])
    assert.throws(() => merchantSelectionCommand({ ...valid, ...patch }));
  assert.equal(
    merchantSelectionCommand({
      operation: "verify",
      gateway: "iyzico",
      draft_revision: 1,
      password: "synthetic",
      mfa_code: "",
    }).operation,
    "verify",
  );
  assert.throws(() => merchantCheckoutInstallation({}));
});
test("merchant amount reservations use exact currency precision and reject unknown currencies", () => {
  assert.equal(merchantAmountMinor("12.34", "usd"), "1234");
  assert.equal(merchantAmountMinor("1.001", "kwd"), "1001");
  for (const [amount, currency] of [
    ["1.001", "usd"],
    ["0", "usd"],
    ["-1", "usd"],
    ["2", "btc"],
    ["1", "constructor"],
  ])
    assert.throws(() => merchantAmountMinor(amount, currency));
});
test("credential probes use bounded fixed-host reads, no redirects, no payment creation", async () => {
  for (const gateway of ["stripe", "moyasar", "iyzico"]) {
    const result = await probeConventionalAccount(
      gateway,
      { secret_key: "sk_test_synthetic", api_key: "synthetic" },
      async (url, options) => {
        assert.equal(options.redirect, "error");
        assert.equal(options.credentials, "omit");
        assert.ok(options.signal);
        assert.match(
          url,
          /^https:\/\/(api.stripe.com\/v1\/balance|api.moyasar.com\/v1\/payments\?per=1|sandbox-api.iyzipay.com\/payment\/bin\/check)$/,
        );
        const response =
          gateway === "stripe"
            ? { object: "balance", livemode: false, available: [], pending: [] }
            : gateway === "moyasar"
              ? { payments: [] }
              : {
                  status: "success",
                  binNumber: "554960",
                  conversationId: JSON.parse(options.body).conversationId,
                };
        if (gateway === "iyzico") {
          assert.equal(options.method, "POST");
          assert.match(options.headers["x-iyzi-rnd"], /^[a-f0-9]{48}$/);
          assert.equal(JSON.parse(options.body).binNumber, "554960");
        } else assert.equal(options.method, "GET");
        return Response.json(response);
      },
    );
    assert.equal(result, "read_confirmed");
    assert.equal(
      await probeConventionalAccount(
        gateway,
        { secret_key: "sk_test_synthetic", api_key: "synthetic" },
        async () => new Response("", { status: 401 }),
      ),
      "read_rejected",
    );
    assert.equal(
      await probeConventionalAccount(
        gateway,
        { secret_key: "sk_test_synthetic", api_key: "synthetic" },
        async () => Response.json({ secret: "must not leak" }),
      ),
      "unavailable",
    );
    assert.equal(
      await probeConventionalAccount(
        gateway,
        { secret_key: "sk_test_synthetic", api_key: "synthetic" },
        async () =>
          new Response("x".repeat(66000), {
            headers: { "content-type": "application/json" },
          }),
      ),
      "unavailable",
    );
  }
});

test("merchant Store admission rejects manual/system fallback and caller-supplied payment data", async () => {
  const {
    checkoutWriteMiddleware,
  } = require("../apps/backend/.medusa/server/src/lib/checkout-write-middleware.js");
  const before = process.env.MERCHANT_TEST_CHECKOUT_ENABLED;
  process.env.MERCHANT_TEST_CHECKOUT_ENABLED = "true";
  try {
    for (const body of [
      { provider_id: "pp_system_default" },
      { provider_id: "pp_nowpayments_nowpayments" },
      { provider_id: "pp_iyzico_iyzico" },
      { provider_id: ["pp_stripe_stripe"] },
      {
        provider_id: "pp_stripe_stripe",
        data: { session_id: "payses_attacker" },
      },
    ]) {
      let rejected;
      await checkoutWriteMiddleware(
        {
          originalUrl:
            "/store/payment-collections/pay_col_synthetic/payment-sessions",
          body,
          scope: {
            resolve() {
              throw Error("must reject before DB/provider");
            },
          },
        },
        { headersSent: false, destroyed: false },
        (error) => {
          rejected = error;
        },
      );
      assert.ok(rejected);
    }
  } finally {
    if (before === undefined) delete process.env.MERCHANT_TEST_CHECKOUT_ENABLED;
    else process.env.MERCHANT_TEST_CHECKOUT_ENABLED = before;
  }
});
