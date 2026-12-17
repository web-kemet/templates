// Disposable Medusa module acceptance. No provider network or merchant credentials.
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const {
  Modules,
  ContainerRegistrationKeys,
} = require("@medusajs/framework/utils");
module.exports = async function ({ container }) {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  Object.assign(process.env, {
    MERCHANT_TEST_CHECKOUT_ENABLED: "true",
    PAYMENT_INSTALLATION_ID: "native-merchant-test",
    PAYMENT_CREDENTIAL_ACTIVE_KEY_ID: "test",
    PAYMENT_CREDENTIAL_KEYS: JSON.stringify({
      test: randomBytes(32).toString("base64"),
    }),
    PAYMENT_STOREFRONT_ORIGIN: "https://store.example.test",
    PAYMENT_CHECKOUT_BRIDGE_SECRET:
      "synthetic-merchant-bridge-more-than32-characters",
  });
  const base = process.env.CHECKOUT_MERCHANT_MODULE_ROOT;
  const { writeMerchantGatewayDraft, merchantGatewayCommand } = require(
    base + "/lib/payment-connection/gateway-drafts.js",
  );
  const { verifyMerchantGateway } = require(
    base + "/lib/payment-connection/merchant-probe.js",
  );
  const { changeMerchantSelection, merchantSessionConfiguration } = require(
    base + "/lib/payment-connection/merchant-checkout.js",
  );
  const payments = container.resolve(Modules.PAYMENT),
    db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  assert.equal(
    container.resolve("gatewaySettings").merchantCheckoutDatabase().client
      .config.client,
    "pg",
  );
  for (const gateway of ["stripe", "iyzico", "moyasar"])
    assert.equal(
      payments.paymentProviderService_.retrieveProvider(
        `pp_${gateway}_${gateway}`,
      ).constructor.identifier,
      gateway,
    );
  const draft = await writeMerchantGatewayDraft(
    container,
    "iyzico",
    "user_synthetic",
    merchantGatewayCommand({
      operation: "save",
      environment: "test",
      revision: 0,
      password: "synthetic",
      mfa_code: "",
      credentials: {
        api_key: "synthetic_merchant_api",
        secret_key: "synthetic_merchant_secret",
      },
    }),
  );
  await verifyMerchantGateway(
    container,
    "iyzico",
    "user_synthetic",
    draft.revision,
    process.env,
    async (url, options) =>
      Response.json({
        status: "success",
        conversationId: JSON.parse(options.body).conversationId,
        binNumber: "554960",
      }),
  );
  await changeMerchantSelection(container, "user_synthetic", {
    operation: "enable",
    gateway: "iyzico",
    revision: 0,
    draft_revision: draft.revision,
  });
  const collection = await payments.createPaymentCollections({
    amount: 22,
    currency_code: "try",
  });
  const session = await payments.createPaymentSession(collection.id, {
    provider_id: "pp_iyzico_iyzico",
    amount: 22,
    currency_code: "try",
    data: {},
  });
  assert.equal(session.data.stage, "awaiting_details");
  assert.equal(session.data.merchant_session_id, session.id);
  const pinned = await merchantSessionConfiguration(
    container,
    "iyzico",
    session.id,
  );
  assert.equal(pinned.pin.amount_minor, "2200");
  const provider =
    payments.paymentProviderService_.retrieveProvider("pp_iyzico_iyzico");
  await assert.rejects(
    provider.retrievePayment({ data: { ...session.data, amount_minor: "1" } }),
    /proof mismatch/,
  );
  await changeMerchantSelection(container, "user_synthetic", {
    operation: "disable",
    revision: 1,
  });
  const after = await provider.retrievePayment({ data: session.data });
  assert.equal(after.data.stage, "awaiting_details");
  await assert.rejects(
    payments.createPaymentSession(collection.id, {
      provider_id: "pp_iyzico_iyzico",
      amount: 22,
      currency_code: "try",
      data: {},
    }),
    /not selected/,
  );
  assert.equal(
    (await db("merchant_payment_session").where({ session_id: session.id }))
      .length,
    1,
  );

  // Exercise the actual installed Stripe/Moyasar classes through the credential adapter.
  for (const gateway of ["stripe", "moyasar"]) {
    const saved = await writeMerchantGatewayDraft(
      container,
      gateway,
      "user_synthetic",
      merchantGatewayCommand({
        operation: "save",
        environment: "test",
        revision: 0,
        password: "synthetic",
        mfa_code: "",
        credentials: {
          secret_key: "sk_test_nativeMerchant",
          publishable_key: "pk_test_nativeMerchant",
          webhook_secret:
            gateway === "stripe"
              ? "whsec_nativeMerchant"
              : "syntheticNativeMerchantWebhook",
        },
      }),
    );
    await verifyMerchantGateway(
      container,
      gateway,
      "user_synthetic",
      saved.revision,
      process.env,
      async () =>
        Response.json(
          gateway === "stripe"
            ? { object: "balance", livemode: false, available: [], pending: [] }
            : { payments: [] },
        ),
    );
    const active = await require(
      base + "/lib/payment-connection/merchant-checkout.js",
    ).readMerchantSelection(container);
    await changeMerchantSelection(container, "user_synthetic", {
      operation: "enable",
      gateway,
      revision: active.revision,
      draft_revision: saved.revision,
    });
    const adapter = payments.paymentProviderService_.retrieveProvider(
        `pp_${gateway}_${gateway}`,
      ),
      originalFactory = adapter.createProvider.bind(adapter);
    let creates = 0;
    adapter.createProvider = (binding) => {
      const impl = originalFactory(binding);
      assert.equal(binding.credentials.secret_key, "sk_test_nativeMerchant");
      if (gateway === "stripe")
        impl.stripe_.paymentIntents.create = async (input) => {
          creates++;
          assert.equal(input.amount, 2200);
          return {
            id: "pi_nativeMerchant",
            status: "requires_payment_method",
            amount: 2200,
            currency: "usd",
            client_secret: "synthetic_scoped_secret",
          };
        };
      else
        impl.client_.createPaymentIntent = async (input) => {
          creates++;
          assert.equal(input.amount, 2200);
          return {
            id: "syntheticMerchantIntent",
            client_secret: "synthetic_scoped_secret",
            amount: 2200,
            currency: "SAR",
            status: "created",
            expires_at: new Date(Date.now() + 3600000).toISOString(),
          };
        };
      return impl;
    };
    const currency = gateway === "stripe" ? "usd" : "sar",
      pc = await payments.createPaymentCollections({
        amount: 22,
        currency_code: currency,
      });
    const issued = await payments.createPaymentSession(pc.id, {
      provider_id: `pp_${gateway}_${gateway}`,
      amount: 22,
      currency_code: currency,
      data: {},
    });
    assert.equal(creates, 1);
    assert.equal(issued.data.merchant_session_id, issued.id);
    assert.ok(issued.data.merchant_signature);
    await assert.rejects(
      adapter.updatePayment({
        data: issued.data,
        amount: 1,
        currency_code: currency,
      }),
      /amount changes/,
    );
    await assert.rejects(
      adapter.getPaymentStatus({
        data: { ...issued.data, merchant_signature: "0".repeat(64) },
      }),
      /proof mismatch/,
    );
    // Native update persists only provider output, never the signed sensitive input projection.
    const reloaded = await db("payment_session")
      .where({ id: issued.id })
      .first();
    assert.deepEqual(reloaded.data, issued.data);
    adapter.createProvider = originalFactory;
  }
  console.log(
    "Merchant module acceptance: three providers resolved; immutable native pin; tamper rejection; disabled admission; old session recovery PASS",
  );
};
