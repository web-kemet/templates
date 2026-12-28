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
  const {
    changeMerchantSelection,
    merchantSessionConfiguration,
    readMerchantSelection,
    reserveMerchantSession,
  } = require(base + "/lib/payment-connection/merchant-checkout.js");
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
  async function rotateSavedAccount(
    gateway,
    previousDraftRevision,
    oldSessionId,
  ) {
    const original = await merchantSessionConfiguration(
      container,
      gateway,
      oldSessionId,
    );
    let current = await readMerchantSelection(container);
    assert.equal(current.saved_credentials_in_use, true);
    const saved = await writeMerchantGatewayDraft(
      container,
      gateway,
      "user_synthetic",
      merchantGatewayCommand({
        operation: "save",
        environment: "test",
        revision: previousDraftRevision,
        password: "synthetic",
        mfa_code: "",
        credentials:
          gateway === "iyzico"
            ? {
                api_key: "synthetic_merchant_rotated_api",
                secret_key: "synthetic_merchant_rotated_secret",
              }
            : {
                secret_key: "sk_test_rotatedNativeMerchant",
                publishable_key: "pk_test_rotatedNativeMerchant",
                webhook_secret:
                  gateway === "stripe"
                    ? "whsec_rotatedNativeMerchant"
                    : "syntheticRotatedMerchantWebhook",
              },
      }),
    );
    current = await readMerchantSelection(container);
    assert.equal(current.rotation_available, true);
    assert.equal(current.saved_credentials_in_use, false);
    assert.equal(current.selected_draft_revision, previousDraftRevision);
    const stillOld = await reserveMerchantSession(container, gateway, {
      session_id: `payses_${gateway}BeforeRotation`,
      amount: 22,
      currency_code:
        gateway === "stripe" ? "usd" : gateway === "iyzico" ? "try" : "sar",
    });
    assert.deepEqual(
      stillOld.credentials,
      original.credentials,
      "Saving a replacement must not silently switch accounts",
    );
    const command = {
      operation: "rotate",
      gateway,
      revision: current.revision,
      draft_revision: saved.revision,
    };
    await assert.rejects(
      changeMerchantSelection(container, "user_synthetic", command),
      /verification/,
    );
    await verifyMerchantGateway(
      container,
      gateway,
      "user_synthetic",
      saved.revision,
      process.env,
      async (url, opts) =>
        Response.json(
          gateway === "stripe"
            ? { object: "balance", livemode: false, available: [], pending: [] }
            : gateway === "moyasar"
              ? { payments: [] }
              : {
                  status: "success",
                  binNumber: "554960",
                  conversationId: JSON.parse(opts.body).conversationId,
                },
        ),
    );
    await assert.rejects(
      changeMerchantSelection(container, "user_synthetic", {
        ...command,
        operation: "enable",
      }),
      /explicit credential rotation/,
    );
    const race = await Promise.allSettled([
      changeMerchantSelection(container, "user_synthetic", command),
      changeMerchantSelection(container, "user_synthetic", command),
    ]);
    assert.equal(race.filter((r) => r.status === "fulfilled").length, 1);
    current = await readMerchantSelection(container);
    assert.equal(current.revision, command.revision + 1);
    assert.equal(current.saved_credentials_in_use, true);
    assert.equal(current.rotation_available, false);
    assert.equal(current.selected_draft_revision, saved.revision);
    const replacement = await reserveMerchantSession(container, gateway, {
      session_id: `payses_${gateway}AfterRotation`,
      amount: 22,
      currency_code:
        gateway === "stripe" ? "usd" : gateway === "iyzico" ? "try" : "sar",
    });
    assert.notDeepEqual(replacement.credentials, original.credentials);
    assert.notEqual(
      replacement.pin.credential_version_id,
      original.pin.credential_version_id,
    );
    assert.notEqual(replacement.bindingSecret, original.bindingSecret);
    assert.deepEqual(
      (await merchantSessionConfiguration(container, gateway, oldSessionId))
        .credentials,
      original.credentials,
    );
    assert.deepEqual(
      (await merchantSessionConfiguration(container, gateway, oldSessionId))
        .pin,
      original.pin,
    );
    await assert.rejects(
      changeMerchantSelection(container, "user_synthetic", {
        ...command,
        revision: current.revision,
      }),
      /different saved version/,
    );
    assert.equal(
      (
        await db("merchant_payment_selection_audit")
          .where({
            installation_id: process.env.PAYMENT_INSTALLATION_ID,
            revision: current.revision,
          })
          .first()
      ).operation,
      "rotated",
    );
    assert.ok(
      !/sk_test|sealed_|credential_version_id|bindingSecret/.test(
        JSON.stringify(current),
      ),
    );
    // Leave downstream independent money fixtures on their original synthetic account,
    // using the supported save/check/rotate workflow rather than rewriting any history.
    const restored = await writeMerchantGatewayDraft(
      container,
      gateway,
      "user_synthetic",
      merchantGatewayCommand({
        operation: "save",
        environment: "test",
        revision: saved.revision,
        password: "synthetic",
        mfa_code: "",
        credentials: original.credentials,
      }),
    );
    await verifyMerchantGateway(
      container,
      gateway,
      "user_synthetic",
      restored.revision,
      process.env,
      async (url, opts) =>
        Response.json(
          gateway === "stripe"
            ? { object: "balance", livemode: false, available: [], pending: [] }
            : gateway === "moyasar"
              ? { payments: [] }
              : {
                  status: "success",
                  binNumber: "554960",
                  conversationId: JSON.parse(opts.body).conversationId,
                },
        ),
    );
    await changeMerchantSelection(container, "user_synthetic", {
      operation: "rotate",
      gateway,
      revision: current.revision,
      draft_revision: restored.revision,
    });
    return readMerchantSelection(container);
  }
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
  const iyzicoRotated = await rotateSavedAccount(
    "iyzico",
    draft.revision,
    session.id,
  );
  await changeMerchantSelection(container, "user_synthetic", {
    operation: "disable",
    revision: iyzicoRotated.revision,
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
    await rotateSavedAccount(gateway, saved.revision, issued.id);
    adapter.createProvider = originalFactory;
  }
  const { Migration20261229000100 } = require(
    base + "/modules/gateway-settings/migrations/Migration20261229000100.js",
  );
  const rotationMigration = new Migration20261229000100();
  await rotationMigration.down();
  await assert.rejects(
    db.transaction(async (trx) => {
      for (const query of rotationMigration.getQueries()) await trx.raw(query);
    }),
    /rotation history prevents downgrade/,
  );
  console.log(
    "Merchant module acceptance: three providers resolved; immutable native pin; tamper rejection; disabled admission; old session recovery; explicit concurrent rotation for all three gateways; old/new account separation PASS",
  );
};
