// Disposable-only composition test. No provider network, activation API or order dispatch.
const assert = require("node:assert/strict");
const { createHash, createHmac, randomBytes } = require("node:crypto");
const { resolve, dirname } = require("node:path");
const {
  Modules,
  ContainerRegistrationKeys,
} = require("@medusajs/framework/utils");
const hash = (v) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex");
module.exports = async function ({ container, db }) {
  assert.equal(process.env.CHECKOUT_NATIVE_PROBE_DIR, process.cwd());
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  const dir = dirname(process.env.CHECKOUT_ORDER_QUOTE_MODULE);
  const { installNativeAdmissionOrderGuards } = require(
    resolve(dir, "native-order-guards.js"),
  );
  await db.transaction(async (trx) => {
    await trx.raw("set local lock_timeout='2s'");
    await installNativeAdmissionOrderGuards(trx);
  });
  const { installInitialAdmissionFreezeGuards } = require(
    resolve(dir, "native-freeze.js"),
  );
  await db.transaction(async (trx) => {
    await trx.raw("set local lock_timeout='2s'");
    await installInitialAdmissionFreezeGuards(trx);
  });
  const { installInitialInventoryGuards } = require(
    resolve(dir, "native-inventory-guards.js"),
  );
  await db.transaction((trx) => installInitialInventoryGuards(trx));
  const { installNativeAccountingGuards } = require(
    resolve(dir, "native-accounting-guards.js"),
  );
  await db.transaction((trx) => installNativeAccountingGuards(trx));
  const { completePreparedAdmission } = require(
    resolve(dir, "complete-prepared-admission.js"),
  );
  const {
    bindNewCheckoutOwner,
    assertCheckoutOwner,
    installCheckoutOwnerGuards,
  } = require(resolve(dir, "checkout-owner.js"));
  const ownerGuards = await db.raw(
    "select count(*)::integer as n from pg_trigger where tgname='gateway_checkout_owner_capture' and not tgisinternal",
  );
  if (ownerGuards.rows[0].n === 0)
    await db.transaction((trx) => installCheckoutOwnerGuards(trx));
  const { handleOwnedCheckoutHttp } = require(
    resolve(dir, "owned-checkout-http.js"),
  );
  const nativeCompleteRoute = require(
    resolve(dir, "../../api/store/nowpayments/native-complete/route.js"),
  );
  const { createVersionedInvoice } = require(
    resolve(dir, "invoice-configuration.js"),
  );
  const { changeInvoiceDrain } = require(resolve(dir, "invoice-drain.js"));
  const { captureNativeCartQuote } = require(
    resolve(dir, "capture-native-cart.js"),
  );
  const { reserveCapturedNativeOrderAdmission } = require(
    resolve(dir, "reserve-admission.js"),
  );
  const { readVersionedAdmissionSettlement } = require(
    resolve(dir, "versioned-settlement.js"),
  );
  const { reserveQueuedNativeOrderAdmission, runCheckoutPreparation } = require(
    resolve(dir, "prepare-checkout.js"),
  );
  const { checkoutFiatMinorUnits } = require(resolve(dir, "fiat-amount.js"));
  const { saveConnectionDraft } = require(
    resolve(dir, "../payment-connection/repository.js"),
  );
  const { checkoutSnapshot } = require(resolve(dir, "../checkout-snapshot.js"));
  const { checkoutPricingFingerprint } = require(
    resolve(dir, "../checkout-pricing.js"),
  );
  const env = {
    PAYMENT_INSTALLATION_ID: "native-integration-test",
    PAYMENT_CREDENTIAL_ACTIVE_KEY_ID: "scratchkey",
    PAYMENT_CREDENTIAL_KEYS: JSON.stringify({
      scratchkey: randomBytes(32).toString("base64"),
    }),
    REDIS_URL: "redis://synthetic-not-connected:6379",
    NOWPAYMENTS_CHECKOUT_BRIDGE_SECRET:
      "synthetic-http-bridge-secret-at-least-32-characters",
  };
  const prior = Object.fromEntries(
    Object.keys(env).map((k) => [k, process.env[k]]),
  );
  const oldFetch = globalThis.fetch;
  Object.assign(process.env, env);
  let calls = 0,
    invoicePosts = 0;
  let httpServer;
  try {
    const cartService = container.resolve(Modules.CART),
      paymentService = container.resolve(Modules.PAYMENT);
    const product = await container.resolve(Modules.PRODUCT).createProducts({
      title: "Synthetic tracked integration product",
      handle: "synthetic-tracked-integration",
      status: "published",
      variants: [
        {
          title: "Synthetic tracked variant",
          manage_inventory: true,
          allow_backorder: false,
        },
      ],
    });
    const variants = await container
      .resolve(Modules.PRODUCT)
      .listProductVariants({ product_id: product.id });
    assert.equal(variants.length, 1);
    const salesChannel = await container
      .resolve(Modules.SALES_CHANNEL)
      .createSalesChannels({ name: "Synthetic integration channel" });
    const stockLocation = await container
      .resolve(Modules.STOCK_LOCATION)
      .createStockLocations({ name: "Synthetic integration warehouse" });
    await db("sales_channel_stock_location").insert({
      id: "scsl_integration",
      sales_channel_id: salesChannel.id,
      stock_location_id: stockLocation.id,
    });
    const inventoryService = container.resolve(Modules.INVENTORY);
    const inventoryItem = await inventoryService.createInventoryItems({
      sku: "integration-tracked-only",
      requires_shipping: true,
    });
    await inventoryService.createInventoryLevels({
      inventory_item_id: inventoryItem.id,
      location_id: stockLocation.id,
      stocked_quantity: 5,
    });
    await db("product_variant_inventory_item").insert({
      id: "pvitem_integration",
      variant_id: variants[0].id,
      inventory_item_id: inventoryItem.id,
      required_quantity: 1,
    });
    const cart = await cartService.createCarts({
      sales_channel_id: salesChannel.id,
      currency_code: "usd",
      email: "integration-synthetic@example.test",
      locale: "en",
      shipping_address: {
        first_name: "Synthetic",
        last_name: "Integration",
        address_1: "Test only",
        country_code: "us",
      },
    });
    const owner = {
      capability: randomBytes(32).toString("hex"),
      customerId: null,
    };
    await db.transaction((trx) => bindNewCheckoutOwner(trx, cart.id, owner));
    await db.transaction((trx) => assertCheckoutOwner(trx, cart.id, owner));
    assert.ok(
      !JSON.stringify(await db("gateway_checkout_owner")).includes(
        owner.capability,
      ),
    );
    await assert.rejects(
      db.transaction((trx) =>
        assertCheckoutOwner(trx, cart.id, {
          ...owner,
          capability: randomBytes(32).toString("hex"),
        }),
      ),
      /Checkout unavailable/,
    );
    await assert.rejects(
      cartService.updateCarts(cart.id, { customer_id: "cus_other" }),
      /Checkout owner cart identity protected/,
    );
    await cartService.addLineItems(cart.id, [
      {
        title: "Synthetic integration item",
        quantity: 2,
        unit_price: "10",
        variant_id: variants[0].id,
      },
    ]);
    const line = await db("cart_line_item").where({ cart_id: cart.id }).first();
    await db("cart_line_item_tax_line").insert({
      id: "integration-tax",
      item_id: line.id,
      code: "integration-tax",
      rate: 10,
    });
    const capture = () =>
      db.transaction(async (trx) => {
        await trx.raw("set local lock_timeout='2s'");
        return captureNativeCartQuote(trx, cart.id);
      });
    const captured = await capture(),
      minor = checkoutFiatMinorUnits(captured.quote.totals.total, "usd");
    assert.equal(minor, "2200");
    const session = "payses_integration",
      key = hash(["nowpayments", session]);
    const options = {
      accountHash: "e".repeat(64),
      bindingSecret: "synthetic-integration-independent-binding-secret",
      ipnCallbackUrl: "https://api.example.test/ipn",
      successUrl: "https://store.example.test/return",
      cancelUrl: "https://store.example.test/cancel",
      payCurrency: "btc",
      fiatCurrencies: ["usd"],
    };
    const configHash = hash([
      options.ipnCallbackUrl,
      options.successUrl,
      options.cancelUrl,
      options.payCurrency,
      options.fiatCurrencies,
      "exact-finished-v1",
    ]);
    const attempt = {
      id: `gat_${key}`,
      session_key: key,
      provider: "nowpayments",
      account_hash: options.accountHash,
      session_id: session,
      request_hash: hash([
        options.accountHash,
        session,
        minor,
        "usd",
        "btc",
        configHash,
      ]),
      reference: `np_${key}`,
      amount_minor: minor,
      currency: "usd",
      pay_currency: "btc",
      state: "ready",
      invoice_id: "3001",
      invoice_key: hash(["nowpayments", options.accountHash, "3001"]),
    };
    const data = {
      attempt_id: attempt.id,
      session_id: session,
      account_hash: options.accountHash,
      signature: createHmac("sha256", options.bindingSecret)
        .update(JSON.stringify([attempt.id, session, options.accountHash]))
        .digest("hex"),
    };
    const collection = await paymentService.createPaymentCollections({
      currency_code: "usd",
      amount: captured.quote.totals.total,
    });
    await db("cart_payment_collection").insert({
      id: "integration-cart-payment",
      cart_id: cart.id,
      payment_collection_id: collection.id,
    });
    await db("payment_session").insert({
      id: session,
      payment_collection_id: collection.id,
      provider_id: "pp_nowpayments_integration",
      currency_code: "usd",
      amount: "22",
      raw_amount: JSON.stringify({ value: "22", precision: 20 }),
      data: JSON.stringify(data),
    });
    const paymentKey = hash(["nowpayments", options.accountHash, "4001"]);
    const context = {
      installation_id: env.PAYMENT_INSTALLATION_ID,
      cart_id: cart.id,
      session_id: session,
      provider_id: "pp_nowpayments_integration",
      quote_hash: captured.quote_hash,
      snapshot_hash: checkoutSnapshot(captured.cart),
      pricing_snapshot_hash: checkoutPricingFingerprint(captured.cart),
      account_hash: options.accountHash,
      amount: captured.quote.totals.total,
      currency: "usd",
    };
    await db("gateway_checkout").insert({
      id: "gco_integration",
      cart_id: cart.id,
      session_id: session,
      provider_id: context.provider_id,
      state: "ready",
      snapshot_hash: context.snapshot_hash,
      pricing_snapshot_hash: context.pricing_snapshot_hash,
    });
    await saveConnectionDraft(
      container,
      "user_synthetic",
      0,
      "synthetic-integration-api-key-not-live",
      "synthetic-integration-ipn-secret-not-live-000000",
    );
    // Test setup only; no acceptance/activation API is bypassed in any deployed DB.
    await db("gateway_connection")
      .where({ id: "nowpayments" })
      .update({ state: "enabled" });
    globalThis.fetch = async (url, request) => {
      if (url === "https://api.nowpayments.io/v1/invoice") {
        invoicePosts++;
        assert.equal(request.method, "POST");
        assert.equal(
          request.headers["x-api-key"],
          "synthetic-integration-api-key-not-live",
        );
        const body = JSON.parse(request.body);
        assert.equal(body.success_url, options.successUrl);
        assert.equal(body.ipn_callback_url, options.ipnCallbackUrl);
        return new Response(
          JSON.stringify({
            id: "3001",
            order_id: body.order_id,
            price_amount: 22,
            price_currency: "usd",
            invoice_url: "https://nowpayments.io/payment/?iid=3001",
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      calls++;
      assert.equal(url, "https://api.nowpayments.io/v1/payment/4001");
      assert.equal(request.method, "GET");
      assert.equal(
        request.headers["x-api-key"],
        "synthetic-integration-api-key-not-live",
      );
      return new Response(
        JSON.stringify({
          payment_id: "4001",
          payment_status: "finished",
          invoice_id: "3001",
          order_id: attempt.reference,
          price_amount: "22",
          price_currency: "usd",
          pay_currency: "btc",
          pay_amount: "0.001",
          actually_paid: "0.001",
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    };
    const issued = await Promise.all([
      createVersionedInvoice(
        container,
        options,
        { session_id: session, amount: "22", currency_code: "usd" },
        env,
      ),
      createVersionedInvoice(
        container,
        options,
        { session_id: session, amount: "22", currency_code: "usd" },
        env,
      ),
    ]);
    assert.equal(invoicePosts, 1);
    assert.equal(issued[0].id, "3001");
    assert.deepEqual(issued[0], issued[1]);
    assert.equal(issued[0].data.signature, data.signature);
    await db("payment_session")
      .where({ id: session })
      .update({ data: JSON.stringify(issued[0].data) });
    await db("gateway_payment_binding").insert({
      id: `gpb_${paymentKey}`,
      payment_key: paymentKey,
      attempt_id: attempt.id,
      account_hash: options.accountHash,
      payment_id: "4001",
    });
    let read = await readVersionedAdmissionSettlement(
      container,
      options,
      {
        data,
        session_id: session,
        amount: "22",
        currency_code: "usd",
        quote_hash: captured.quote_hash,
      },
      env,
    );
    assert.equal(read.status, "verified");
    assert.equal(calls, 1);
    // Version-aware regression moved from the obsolete hand-built repository schema.
    // All native migrations and real invoice/session/cart pins already exist here.
    const regressionInput = {
      data,
      session_id: session,
      amount: "22",
      currency_code: "usd",
      quote_hash: captured.quote_hash,
    };
    const readRegression = (overrides = {}, readEnv = env) =>
      readVersionedAdmissionSettlement(
        container,
        { ...options, ...overrides },
        regressionInput,
        readEnv,
      );
    let regression = await readRegression({
      apiKey: "synthetic-wrong-caller-key",
      fetch: () => {
        throw Error("Caller-selected transport must not execute");
      },
    });
    assert.equal(regression.status, "verified");
    assert.equal(Object.isFrozen(regression.evidence), true);
    assert.ok(
      !JSON.stringify(regression).includes(
        "synthetic-integration-api-key-not-live",
      ),
    );
    const selectedConnection = await db("gateway_connection")
      .where({ id: "nowpayments" })
      .first();
    assert.equal(
      regression.evidence.connection.credential_version_id,
      selectedConnection.credential_version_id,
    );
    const beforeMissingKey = calls;
    await assert.rejects(
      readRegression(
        {},
        {
          ...env,
          PAYMENT_CREDENTIAL_KEYS: JSON.stringify({
            scratchkey: randomBytes(32).toString("base64"),
          }),
        },
      ),
      /^Error: Versioned settlement read unavailable$/,
    );
    assert.equal(
      calls,
      beforeMissingKey,
      "An unavailable vault key must fail before provider I/O",
    );
    for (const state of ["configured", "disabled", "draining"]) {
      try {
        await db("gateway_connection")
          .where({ id: "nowpayments" })
          .update({ state });
        const beforeBlocked = calls;
        await assert.rejects(
          readRegression(),
          /^Error: Versioned settlement read unavailable$/,
        );
        assert.equal(
          calls,
          beforeBlocked,
          "An unauthorized connection state must not call provider",
        );
      } finally {
        await db("gateway_connection")
          .where({ id: "nowpayments" })
          .update({ state: selectedConnection.state });
      }
    }
    const normalFetch = globalThis.fetch;
    try {
      globalThis.fetch = async (...args) => {
        const response = await normalFetch(...args);
        // A concurrent committed writer succeeds while the network request is outside locks.
        await db.transaction(async (trx) => {
          await trx.raw("set local lock_timeout='250ms'");
          await trx("gateway_connection")
            .where({ id: "nowpayments" })
            .update({
              state: "disabled",
              revision: selectedConnection.revision + 1,
            });
        });
        return response;
      };
      const beforeConcurrent = calls;
      await assert.rejects(
        readRegression(),
        /^Error: Versioned settlement read unavailable$/,
      );
      assert.equal(calls, beforeConcurrent + 1);
    } finally {
      globalThis.fetch = normalFetch;
      await db("gateway_connection").where({ id: "nowpayments" }).update({
        state: selectedConnection.state,
        revision: selectedConnection.revision,
      });
    }
    const { sealCredential } = require(
      resolve(dir, "../payment-connection/vault.js"),
    );
    const alternateVersion = `gcv_${randomBytes(16).toString("hex")}`;
    const versionContext = {
      installation: env.PAYMENT_INSTALLATION_ID,
      version: alternateVersion,
    };
    await db("gateway_credential_version").insert({
      id: alternateVersion,
      installation_id: env.PAYMENT_INSTALLATION_ID,
      gateway: "nowpayments",
      key_id: "scratchkey",
      actor_id: "user_synthetic",
      sealed_api_key: JSON.stringify(
        sealCredential(
          "synthetic-alternate-account-key",
          { ...versionContext, field: "api_key" },
          env,
        ),
      ),
      sealed_ipn_secret: JSON.stringify(
        sealCredential(
          "synthetic-alternate-ipn-secret-more-than32",
          { ...versionContext, field: "ipn_secret" },
          env,
        ),
      ),
    });
    try {
      globalThis.fetch = async (...args) => {
        const response = await normalFetch(...args);
        await db("gateway_connection")
          .where({ id: "nowpayments" })
          .update({ credential_version_id: alternateVersion });
        return response;
      };
      const beforeReassignment = calls;
      await assert.rejects(
        readRegression(),
        /^Error: Versioned settlement read unavailable$/,
      );
      assert.equal(
        calls,
        beforeReassignment + 1,
        "Credential reassignment during GET must refuse even without a revision increment",
      );
    } finally {
      globalThis.fetch = normalFetch;
      await db("gateway_connection")
        .where({ id: "nowpayments" })
        .update({
          credential_version_id: selectedConnection.credential_version_id,
        });
    }
    const { lockSettlementReadForAdmission } = require(
      resolve(dir, "lock-settlement-read.js"),
    );
    await require("./locked-settlement-read.cjs")({
      db,
      lock: lockSettlementReadForAdmission,
      context,
      mint: () => readRegression(),
    });
    read = await readRegression();
    const protectedReadBaseline = calls;
    httpServer = require("node:http").createServer(async (req, res) => {
      const chunks = [];
      for await (const part of req) chunks.push(part);
      let body;
      try {
        body = JSON.parse(Buffer.concat(chunks).toString());
      } catch {
        res.statusCode = 400;
        res.end();
        return;
      }
      const request = {
        headers: req.headers,
        body,
        scope: container,
        auth_context: undefined,
      };
      const response = {
        setHeader: (...args) => res.setHeader(...args),
        status(code) {
          res.statusCode = code;
          return this;
        },
        json(value) {
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify(value));
          return this;
        },
      };
      try {
        if (req.url === "/disabled")
          await nativeCompleteRoute.POST(request, response);
        else
          await handleOwnedCheckoutHttp(
            request,
            response,
            req.url === "/status"
              ? "status"
              : req.url === "/bind"
                ? "bind"
                : "submit",
            {
              enabled: true,
              installationOptions: options,
              locationId: stockLocation.id,
              env,
            },
          );
      } catch {
        res.statusCode = 500;
        res.end("{}");
      }
    });
    await new Promise((ok) => httpServer.listen(0, "127.0.0.1", ok));
    const callHttp = async (
      path,
      body = { cart_id: cart.id },
      headers = {},
    ) => {
      const response = await oldFetch(
        `http://127.0.0.1:${httpServer.address().port}${path}`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-checkout-bridge": env.NOWPAYMENTS_CHECKOUT_BRIDGE_SECRET,
            "x-checkout-owner": owner.capability,
            ...headers,
          },
          body: JSON.stringify(body),
        },
      );
      return {
        code: response.status,
        cache: response.headers.get("cache-control"),
        body: await response.json(),
      };
    };
    assert.equal((await callHttp("/disabled")).code, 503);
    assert.equal(
      (await callHttp("/submit", undefined, { "x-checkout-bridge": "wrong" }))
        .code,
      403,
    );
    assert.equal(
      (
        await callHttp("/submit", undefined, {
          "x-checkout-owner": randomBytes(32).toString("hex"),
        })
      ).code,
      403,
    );
    assert.equal(
      (await callHttp("/status", { cart_id: "cart_unknown" })).code,
      403,
    );
    assert.equal(
      (await callHttp("/submit", { cart_id: cart.id, amount: 1 })).code,
      400,
    );
    assert.equal(
      (
        await callHttp("/submit", {
          cart_id: cart.id,
          customer_id: "cus_other",
        })
      ).code,
      400,
    );
    const before = await callHttp("/status");
    assert.equal(before.body.status, "pending");
    assert.equal(before.cache, "private, no-store");
    assert.equal(
      calls,
      protectedReadBaseline,
      "Unauthorized/disabled/status requests must not call provider",
    );
    const newOwnerCart = await cartService.createCarts({
      currency_code: "usd",
    });
    const newOwnerCapability = randomBytes(32).toString("hex");
    const boundHttp = await callHttp(
      "/bind",
      { cart_id: newOwnerCart.id },
      { "x-checkout-owner": newOwnerCapability },
    );
    assert.equal(boundHttp.code, 200);
    assert.equal(boundHttp.body.status, "bound");
    assert.equal(
      (
        await callHttp(
          "/bind",
          { cart_id: newOwnerCart.id },
          { "x-checkout-owner": randomBytes(32).toString("hex") },
        )
      ).code,
      403,
    );
    assert.equal(
      (await callHttp("/bind")).code,
      403,
      "Cannot attach ownership to a nonempty cart",
    );
    const customer = await container
      .resolve(Modules.CUSTOMER)
      .createCustomers({ email: "owner-customer@example.test" });
    const customerCart = await cartService.createCarts({
      currency_code: "usd",
      customer_id: customer.id,
    });
    const customerProof = {
      capability: randomBytes(32).toString("hex"),
      customerId: customer.id,
    };
    await db.transaction((trx) =>
      bindNewCheckoutOwner(trx, customerCart.id, customerProof),
    );
    await db.transaction((trx) =>
      assertCheckoutOwner(trx, customerCart.id, customerProof),
    );
    await assert.rejects(
      db.transaction((trx) =>
        assertCheckoutOwner(trx, customerCart.id, {
          ...customerProof,
          customerId: null,
        }),
      ),
      /Checkout unavailable/,
    );
    await assert.rejects(
      db.transaction((trx) =>
        assertCheckoutOwner(trx, customerCart.id, {
          ...customerProof,
          customerId: "cus_other",
        }),
      ),
      /Checkout unavailable/,
    );
    assert.equal(
      (
        await callHttp(
          "/status",
          { cart_id: customerCart.id },
          {
            "x-checkout-owner": customerProof.capability,
            "x-customer-id": customer.id,
          },
        )
      ).code,
      403,
    );
    await assert.rejects(
      db.transaction(async (trx) => {
        await trx.raw(
          "alter table cart disable trigger gateway_checkout_owner_cart_guard",
        );
        await assertCheckoutOwner(trx, cart.id, owner);
      }),
      /Checkout unavailable/,
    );
    await assert.rejects(
      db.transaction((trx) => bindNewCheckoutOwner(trx, cart.id, owner)),
      /Checkout unavailable/,
    );
    assert.equal(
      calls,
      protectedReadBaseline,
      "Customer spoof/disabled guard requests must not call provider",
    );
    const pin = await db("gateway_invoice_configuration")
      .where({ session_id: session })
      .first();
    assert.equal(pin.configuration_hash, configHash);
    assert.ok(!JSON.stringify(pin).includes(options.bindingSecret));
    assert.ok(
      !JSON.stringify(pin).includes("synthetic-integration-api-key-not-live"),
    );
    const changedOptions = {
      ...options,
      successUrl: "https://new.example.test/return",
      bindingSecret: "changed-independent-signing-secret-not-current",
    };
    const oldInvoiceReplay = await createVersionedInvoice(
      container,
      changedOptions,
      { session_id: session, amount: "22", currency_code: "usd" },
      env,
    );
    assert.deepEqual(oldInvoiceReplay, issued[0]);
    assert.equal(invoicePosts, 1);
    await assert.rejects(
      createVersionedInvoice(
        container,
        options,
        { session_id: session, amount: "23", currency_code: "usd" },
        env,
      ),
      /Invoice obligation changed/,
    );
    await assert.rejects(
      db("gateway_invoice_configuration")
        .where({ session_id: session })
        .update({ configuration_hash: "0".repeat(64) }),
      /Invoice configuration history is append-only/,
    );
    const reserve = () =>
      db.transaction(async (trx) => {
        await trx.raw("set local lock_timeout='2s'");
        return reserveQueuedNativeOrderAdmission(
          trx,
          context,
          read.evidence,
          stockLocation.id,
        );
      });
    // Detect a genuine committed native mutation between provider read and final capture.
    await cartService.updateLineItems(line.id, { quantity: 3 });
    await assert.rejects(reserve(), /Order admission quote mismatch/);
    assert.equal(
      Number((await db("gateway_order_admission").count("* as n").first()).n),
      0,
    );
    await cartService.updateLineItems(line.id, { quantity: 2 });
    const abort = Error("integration caller abort");
    await assert.rejects(
      db.transaction(async (trx) => {
        await reserveCapturedNativeOrderAdmission(trx, context, read.evidence);
        throw abort;
      }),
      (e) => e === abort,
    );
    assert.equal(
      Number((await db("gateway_order_admission").count("* as n").first()).n),
      0,
    );
    const connection = await db("gateway_connection")
      .where({ id: "nowpayments" })
      .first();
    await db("gateway_connection")
      .where({ id: "nowpayments" })
      .update({ state: "disabled", revision: connection.revision + 1 });
    await assert.rejects(
      reserve(),
      /Admission connection version unavailable or changed/,
    );
    assert.equal(
      Number((await db("gateway_order_admission").count("* as n").first()).n),
      0,
    );
    await db("gateway_connection")
      .where({ id: "nowpayments" })
      .update({ state: connection.state, revision: connection.revision });
    const rejectNative =
      /Native (payment obligation unavailable or changed|settlement session data changed)/;
    for (const mutate of [
      (trx) =>
        trx("payment_collection")
          .where({ id: collection.id })
          .update({ amount: 23 }),
      (trx) =>
        trx("payment_collection")
          .where({ id: collection.id })
          .update({ authorized_amount: 1 }),
      (trx) =>
        trx("payment_session")
          .where({ id: session })
          .update({ provider_id: "pp_nowpayments_other" }),
      (trx) =>
        trx("payment_session")
          .where({ id: session })
          .update({
            raw_amount: JSON.stringify({ value: "23", precision: 20 }),
          }),
      (trx) =>
        trx("payment_session")
          .where({ id: session })
          .update({ status: "authorized" }),
      (trx) =>
        trx("payment_session")
          .where({ id: session })
          .update({
            data: JSON.stringify({ ...data, signature: "0".repeat(64) }),
          }),
      (trx) =>
        trx("cart_payment_collection")
          .where({ cart_id: cart.id })
          .update({ deleted_at: trx.fn.now() }),
      (trx) =>
        trx("cart_payment_collection").insert({
          id: "integration-extra-link",
          cart_id: cart.id,
          payment_collection_id: "synthetic-other-collection",
          deleted_at: trx.fn.now(),
        }),
      (trx) =>
        trx("cart_payment_collection").insert({
          id: "integration-other-owner",
          cart_id: "cart_other",
          payment_collection_id: collection.id,
        }),
      (trx) =>
        trx("payment_session").insert({
          id: "payses_secondintegration",
          payment_collection_id: collection.id,
          provider_id: context.provider_id,
          currency_code: "usd",
          amount: "22",
          raw_amount: JSON.stringify({ value: "22", precision: 20 }),
          data: JSON.stringify(data),
          deleted_at: trx.fn.now(),
        }),
      (trx) =>
        trx("payment").insert({
          id: "pay_integrationexisting",
          payment_collection_id: collection.id,
          payment_session_id: session,
          provider_id: context.provider_id,
          currency_code: "usd",
          amount: "22",
          raw_amount: JSON.stringify({ value: "22", precision: 20 }),
          deleted_at: trx.fn.now(),
        }),
    ]) {
      await assert.rejects(
        db.transaction(async (trx) => {
          await mutate(trx);
          await reserveCapturedNativeOrderAdmission(
            trx,
            context,
            read.evidence,
          );
        }),
        rejectNative,
      );
      assert.equal(
        Number((await db("gateway_order_admission").count("* as n").first()).n),
        0,
      );
    }
    // Native graph locks are held by the caller, including against phantom children.
    await db
      .transaction(async (holder) => {
        await holder.raw("set local lock_timeout='2s'");
        await reserveCapturedNativeOrderAdmission(
          holder,
          context,
          read.evidence,
        );
        await assert.rejects(
          db.transaction(async (writer) => {
            await writer.raw("set local lock_timeout='100ms'");
            await writer("payment_session")
              .where({ id: session })
              .update({ status: "authorized" });
          }),
          (e) => e.code === "55P03",
        );
        // Caller abort must roll this otherwise valid reservation back too.
        throw abort;
      })
      .catch((error) => {
        assert.equal(error, abort);
      });
    await assert.rejects(
      db.transaction(async (trx) => {
        await trx.raw(
          "alter table cart disable trigger gateway_native_freeze_check",
        );
        await reserveCapturedNativeOrderAdmission(trx, context, read.evidence);
      }),
      /Native freeze guards unavailable/,
    );
    assert.equal(
      Number((await db("gateway_order_admission").count("* as n").first()).n),
      0,
    );
    assert.equal(
      Number((await db("gateway_admission_freeze").count("* as n").first()).n),
      0,
    );
    await db.raw(
      "create function integration_enqueue_fail() returns trigger language plpgsql as $$ begin raise exception 'synthetic enqueue failure'; end $$;create trigger integration_enqueue_fail before insert on gateway_checkout_preparation for each row execute function integration_enqueue_fail();",
    );
    try {
      await assert.rejects(reserve(), /synthetic enqueue failure/);
    } finally {
      await db.raw(
        "drop trigger integration_enqueue_fail on gateway_checkout_preparation;drop function integration_enqueue_fail();",
      );
    }
    assert.equal((await db("gateway_order_admission")).length, 0);
    assert.equal((await db("gateway_admission_freeze")).length, 0);
    assert.equal((await db("gateway_checkout_preparation")).length, 0);
    const preDrain = await db("gateway_connection")
      .where({ id: "nowpayments" })
      .first();
    const draining = await changeInvoiceDrain(
      container,
      "user_synthetic",
      preDrain.revision,
      "start",
      env.PAYMENT_INSTALLATION_ID,
    );
    assert.equal(draining.state, "draining");
    await assert.rejects(
      changeInvoiceDrain(
        container,
        "user_synthetic",
        draining.revision,
        "finish",
        env.PAYMENT_INSTALLATION_ID,
      ),
      /unresolved obligations/,
    );
    await assert.rejects(
      createVersionedInvoice(
        container,
        options,
        {
          session_id: "payses_blockedDrain",
          amount: "22",
          currency_code: "usd",
        },
        env,
      ),
      /Invalid invoice obligation|Admission connection version unavailable/,
    );
    assert.equal(invoicePosts, 1);
    read = await readVersionedAdmissionSettlement(
      container,
      changedOptions,
      {
        data: issued[0].data,
        session_id: session,
        amount: "22",
        currency_code: "usd",
        quote_hash: captured.quote_hash,
      },
      env,
    );
    assert.equal(read.status, "verified");
    assert.equal(read.evidence.connection.state, "draining");
    const submits = await Promise.all([
      callHttp("/submit"),
      callHttp("/submit"),
    ]);
    assert.equal(submits[0].code, 200);
    assert.equal(submits[0].body.status, "pending");
    assert.equal(submits[1].code, 200);
    assert.equal(submits[1].body.status, "pending");
    const result = await db("gateway_order_admission")
      .where({ cart_id: cart.id })
      .first();
    const unexpectedJournalMutation = Error(
      "Unexpected journal mutation allowed",
    );
    for (const mutate of [
      (trx) =>
        trx("gateway_order_admission")
          .where({ id: result.id })
          .update({ state: "reserved" }),
      (trx) => trx("gateway_order_admission").where({ id: result.id }).delete(),
      (trx) => trx.raw("truncate gateway_order_admission cascade"),
    ])
      await assert.rejects(
        db.transaction(async (trx) => {
          await mutate(trx);
          throw unexpectedJournalMutation;
        }),
        /append-only/,
      );
    const { Migration20261217100100: AdmissionMigration } = require(
      resolve(
        dir,
        "../../modules/payment-ledger/migrations/Migration20261217100100.js",
      ),
    );
    const admissionMigration = new AdmissionMigration();
    await admissionMigration.down();
    await assert.rejects(
      db.transaction(async (trx) => {
        for (const sql of admissionMigration.getQueries()) await trx.raw(sql);
      }),
      /Cannot downgrade/,
    );

    const tick = () => runCheckoutPreparation(container);
    const makeDue = () =>
      db("gateway_checkout_preparation")
        .where({ admission_id: result.id })
        .update({
          available_at: db.raw("clock_timestamp()-interval '1 second'"),
        });
    assert.equal(
      (await db("gateway_checkout_preparation").first()).state,
      "queued",
    );
    assert.equal(result.state, "reserved");
    const stored = await db("gateway_order_admission")
      .where({ id: result.id })
      .first();
    assert.equal(stored.quote_hash, captured.quote_hash);
    assert.deepEqual(stored.quote, captured.quote);
    assert.equal(stored.settlement_evidence.payment_id, "4001");
    assert.equal(
      stored.connection_evidence.installation_id,
      env.PAYMENT_INSTALLATION_ID,
    );
    assert.ok(
      !JSON.stringify(stored).includes(
        "synthetic-integration-api-key-not-live",
      ),
    );
    await assert.rejects(reserve(), (e) => e.code === "23505");
    assert.equal(
      Number((await db("gateway_order_admission").count("* as n").first()).n),
      1,
    );
    const freeze = await db("gateway_admission_freeze")
      .where({ admission_id: result.id })
      .first();
    assert.equal(freeze.cart_id, cart.id);
    assert.equal(freeze.native_evidence.schema, "native-freeze-sha256-v1");
    assert.match(freeze.native_evidence.sha256, /^[a-f0-9]{64}$/);
    assert.ok(!JSON.stringify(freeze).includes(data.signature));
    assert.ok(
      !JSON.stringify(freeze).includes("integration-synthetic@example.test"),
    );
    assert.deepEqual(
      freeze.native_evidence,
      (
        await db.raw("select gateway_native_freeze_projection(?) as value", [
          cart.id,
        ])
      ).rows[0].value,
    );
    for (const mutate of [
      () => cartService.updateLineItems(line.id, { quantity: 4 }),
      () =>
        cartService.updateCarts(cart.id, {
          email: "changed-after-commit@example.test",
        }),
      () =>
        db("cart").where({ id: cart.id }).update({ completed_at: db.fn.now() }),
      () =>
        db("cart_line_item_tax_line")
          .where({ item_id: line.id })
          .update({ rate: 11 }),
      () =>
        db("cart_address")
          .where({ id: captured.cart.shipping_address_id })
          .update({ country_code: "ca" }),
      () => db("cart_line_item").where({ id: line.id }).delete(),
      () =>
        db("payment_session")
          .where({ id: session })
          .update({ status: "authorized" }),
      () =>
        db("payment_session")
          .where({ id: session })
          .update({
            data: JSON.stringify({ ...data, signature: "0".repeat(64) }),
          }),
      () => db("cart_payment_collection").where({ cart_id: cart.id }).delete(),
      () =>
        db("payment_collection")
          .where({ id: collection.id })
          .update({ amount: 99 }),
      () =>
        db("payment").insert({
          id: "pay_afterfreeze",
          payment_collection_id: collection.id,
          payment_session_id: session,
          provider_id: context.provider_id,
          currency_code: "usd",
          amount: "22",
          raw_amount: JSON.stringify({ value: "22", precision: 20 }),
        }),
    ])
      await assert.rejects(mutate(), /Durable native admission freeze changed/);
    await assert.rejects(
      db("cart_payment_collection").insert({
        id: "shared-afterfreeze",
        cart_id: "cart_other",
        payment_collection_id: collection.id,
      }),
      /Durable native admission collection shared/,
    );
    await assert.rejects(
      db("gateway_admission_freeze")
        .where({ admission_id: result.id })
        .update({ native_evidence: {} }),
      /append-only/,
    );
    await assert.rejects(
      db("gateway_admission_freeze")
        .where({ admission_id: result.id })
        .delete(),
      /append-only/,
    );
    await assert.rejects(
      db.raw("truncate cart_line_item cascade"),
      /Durable native freeze prevents truncate/,
    );
    await assert.rejects(
      db.raw("truncate gateway_admission_freeze"),
      /append-only/,
    );
    const unrelated = await cartService.createCarts({
      currency_code: "usd",
      email: "unrelated@example.test",
    });
    await cartService.updateCarts(unrelated.id, {
      email: "unrelated-changed@example.test",
    });
    assert.deepEqual(
      freeze.native_evidence,
      (
        await db.raw("select gateway_native_freeze_projection(?) as value", [
          cart.id,
        ])
      ).rows[0].value,
    );
    const reconnectNativeWorker = async (input) => {
      const descriptor = resolve(process.cwd(), "freeze-reconnect-input.json");
      await require("node:fs/promises").writeFile(
        descriptor,
        JSON.stringify({ cart_id: cart.id, line_id: line.id, ...input }),
        { mode: 0o600 },
      );
      try {
        const childEnv = { ...process.env };
        delete childEnv.REDIS_URL;
        const child = require("node:child_process").spawnSync(
          process.execPath,
          [
            require.resolve("@medusajs/cli/cli.js"),
            "exec",
            "./native-freeze-reconnect.cjs",
          ],
          {
            cwd: process.cwd(),
            env: childEnv,
            encoding: "utf8",
            timeout: 30000,
            maxBuffer: 1024 * 1024,
          },
        );
        assert.equal(child.error, undefined);
        assert.equal(child.status, 0, "New native worker freeze check failed");
      } finally {
        await require("node:fs/promises").rm(descriptor, { force: true });
      }
    };
    await reconnectNativeWorker({});
    const { materializeAdmissionOrder } = require(
      resolve(dir, "materialize-order.js"),
    );
    const orderCount = Number((await db("order").count("* as n").first()).n);
    // Inject a late native association failure: admission must survive, binding/order must not.
    await db.raw(
      `create function integration_order_fail() returns trigger language plpgsql as $$ begin if exists(select 1 from "order" where id=NEW.order_id and metadata->>'gateway_admission_id'='${result.id}') then raise exception 'synthetic materialization late failure'; end if; return NEW; end $$; create trigger integration_order_fail before insert on order_item for each row execute function integration_order_fail();`,
    );
    try {
      await assert.rejects(
        materializeAdmissionOrder(container, result.id),
        /synthetic materialization late failure/,
      );
      assert.equal(
        Number(
          (
            await db("order_cart")
              .where({ cart_id: cart.id })
              .count("* as n")
              .first()
          ).n,
        ),
        0,
      );
      assert.equal(
        Number(
          (
            await db("gateway_admission_freeze")
              .where({ admission_id: result.id })
              .count("* as n")
              .first()
          ).n,
        ),
        1,
      );
      assert.equal(
        Number((await db("order").count("* as n").first()).n),
        orderCount,
      );
      assert.equal(
        Number((await db("gateway_admission_order").count("* as n").first()).n),
        0,
      );
    } finally {
      await db.raw(
        "drop trigger integration_order_fail on order_item;drop function integration_order_fail();",
      );
    }
    // A native caller cannot materialize different financial content under this journal.
    await assert.rejects(
      container.resolve(Modules.ORDER).createOrders({
        currency_code: "usd",
        email: "wrong@example.test",
        no_notification: true,
        items: [{ title: "wrong quote", quantity: 1, unit_price: "1" }],
        metadata: { gateway_admission_id: result.id },
      }),
      /Admission order quote mismatch/,
    );
    assert.equal(
      Number((await db("gateway_admission_order").count("* as n").first()).n),
      0,
    );
    assert.equal(
      Number((await db("order").count("* as n").first()).n),
      orderCount,
    );
    const simultaneous = await Promise.all([
      materializeAdmissionOrder(container, result.id),
      materializeAdmissionOrder(container, result.id),
    ]);
    assert.equal(simultaneous[0].phase, "materialized");
    assert.equal(simultaneous[0].order_id, simultaneous[1].order_id);
    assert.equal(
      Number((await db("order").count("* as n").first()).n),
      orderCount + 1,
    );
    assert.equal(
      Number((await db("gateway_admission_order").count("* as n").first()).n),
      1,
    );
    const finalLinks = await db("order_cart").where({ cart_id: cart.id });
    assert.equal(finalLinks.length, 1);
    assert.equal(finalLinks[0].order_id, simultaneous[0].order_id);
    await assert.rejects(
      db("order_cart").where({ cart_id: cart.id }).delete(),
      /Admission cart order link immutable/,
    );
    await assert.rejects(
      db("order_cart")
        .where({ cart_id: cart.id })
        .update({ order_id: "order_wrong" }),
      /Admission cart order link immutable/,
    );
    await assert.rejects(
      db("order_cart").insert({
        id: "ordcart_conflict",
        cart_id: cart.id,
        order_id: "order_wrong",
      }),
      /Admission cart order link mismatch/,
    );
    const replay = await materializeAdmissionOrder(container, result.id);
    assert.equal(replay.order_id, simultaneous[0].order_id);
    assert.equal(
      Number((await db("order").count("* as n").first()).n),
      orderCount + 1,
    );
    await assert.rejects(
      db("gateway_admission_order").update({ order_id: "order_wrong" }),
      /append-only/,
    );
    await assert.rejects(
      container.resolve(Modules.ORDER).deleteOrders([replay.order_id]),
      /Admission native identity immutable/,
    );
    const orderedItem = await db("order_item")
      .where({ order_id: replay.order_id })
      .first();
    await assert.rejects(
      db("order_line_item")
        .where({ id: orderedItem.item_id })
        .update({ variant_id: "variant_wrong" }),
      /Admission order quote mismatch/,
    );
    await assert.rejects(
      db("gateway_checkout_preparation")
        .where({ admission_id: result.id })
        .update({ state: "prepared" }),
      /Checkout prepared stage inconsistent/,
    );
    await assert.rejects(
      db("gateway_checkout_preparation")
        .where({ admission_id: result.id })
        .update({ location_id: "sloc_other" }),
      /Checkout preparation identity or terminal state protected/,
    );
    await assert.rejects(
      db("gateway_checkout_stage_event").insert({
        admission_id: result.id,
        order_id: simultaneous[0].order_id,
        type: "gateway.order.inventory_reserved.v1",
      }),
      /Checkout prepared stage inconsistent/,
    );
    const { reserveAdmissionInventory } = require(
      resolve(dir, "reserve-inventory.js"),
    );
    const reserveStock = () =>
      db.transaction((trx) =>
        reserveAdmissionInventory(trx, result.id, stockLocation.id),
      );
    await db("inventory_level")
      .where({ inventory_item_id: inventoryItem.id })
      .update({
        stocked_quantity: 0,
        raw_stocked_quantity: JSON.stringify({ value: "0", precision: 20 }),
      });
    assert.equal((await tick()).phase, "retry");
    assert.equal(
      (await db("gateway_checkout_preparation").first()).failure_code,
      "preparation_failed",
    );
    assert.equal((await tick()).phase, "idle");
    await makeDue();
    assert.equal((await db("gateway_admission_inventory")).length, 0);
    assert.equal(
      (await db("reservation_item").where({ external_id: result.id })).length,
      0,
    );
    await db("inventory_level")
      .where({ inventory_item_id: inventoryItem.id })
      .update({
        stocked_quantity: 5,
        raw_stocked_quantity: JSON.stringify({ value: "5", precision: 20 }),
      });
    await db.raw(
      "create function integration_inventory_fail() returns trigger language plpgsql as $$ begin raise exception 'synthetic inventory journal failure'; end $$; create trigger integration_inventory_fail before insert on gateway_admission_inventory for each row execute function integration_inventory_fail();",
    );
    try {
      assert.equal((await tick()).phase, "retry");
      assert.equal((await db("gateway_checkout_stage_event")).length, 0);
    } finally {
      await db.raw(
        "drop trigger integration_inventory_fail on gateway_admission_inventory;drop function integration_inventory_fail();",
      );
    }
    assert.equal(
      (await db("reservation_item").where({ external_id: result.id })).length,
      0,
    );
    assert.equal(
      Number(
        (
          await db("inventory_level")
            .where({ inventory_item_id: inventoryItem.id })
            .first()
        ).reserved_quantity,
      ),
      0,
    );
    await makeDue();
    // Failure after native inventory writes but before durable stage acknowledgement.
    await db.raw(
      "create function integration_stage_fail() returns trigger language plpgsql as $$ begin raise exception 'synthetic private stage failure'; end $$;create trigger integration_stage_fail before insert on gateway_checkout_stage_event for each row execute function integration_stage_fail();",
    );
    try {
      assert.equal((await tick()).phase, "retry");
    } finally {
      await db.raw(
        "drop trigger integration_stage_fail on gateway_checkout_stage_event;drop function integration_stage_fail();",
      );
    }
    assert.equal(
      (await db("reservation_item").where({ external_id: result.id })).length,
      0,
    );
    assert.equal((await db("gateway_admission_inventory")).length, 0);
    assert.equal((await db("gateway_checkout_stage_event")).length, 0);
    assert.equal(
      Number(
        (
          await db("inventory_level")
            .where({ inventory_item_id: inventoryItem.id })
            .first()
        ).reserved_quantity,
      ),
      0,
    );
    assert.ok(
      !JSON.stringify(await db("gateway_checkout_preparation")).includes(
        "synthetic private stage failure",
      ),
    );
    await makeDue();
    await db.raw(
      "create function integration_paid_fail() returns trigger language plpgsql as $$ begin raise exception 'synthetic late accounting failure'; end $$;create trigger integration_paid_fail before insert on gateway_admission_paid_event for each row execute function integration_paid_fail();",
    );
    try {
      assert.equal((await tick()).phase, "retry");
    } finally {
      await db.raw(
        "drop trigger integration_paid_fail on gateway_admission_paid_event;drop function integration_paid_fail();",
      );
    }
    assert.equal((await db("gateway_admission_accounting")).length, 0);
    assert.equal(
      (await db("payment").where({ payment_collection_id: collection.id }))
        .length,
      0,
    );
    assert.equal((await db("gateway_admission_inventory")).length, 0);
    assert.equal((await db("gateway_checkout_stage_event")).length, 0);
    assert.equal(
      (await db("gateway_checkout_preparation").first()).state,
      "retry",
    );
    assert.equal(
      (await db("cart").where({ id: cart.id }).first()).completed_at,
      null,
    );
    assert.equal(
      (await db("payment_collection").where({ id: collection.id }).first())
        .status,
      "not_paid",
    );
    assert.equal(
      (
        await db("order_transaction").where({
          order_id: simultaneous[0].order_id,
        })
      ).length,
      0,
    );
    assert.equal(
      (
        await db("order_payment_collection").where({
          order_id: simultaneous[0].order_id,
        })
      ).length,
      0,
    );
    assert.equal(
      Number(
        (
          await db("inventory_level")
            .where({ inventory_item_id: inventoryItem.id })
            .first()
        ).reserved_quantity,
      ),
      0,
    );
    // No full transition: an inserted intent cannot authorize leaving a partial graph.
    await assert.rejects(
      db.transaction(async (trx) => {
        await reserveAdmissionInventory(trx, result.id, stockLocation.id);
        await trx("gateway_checkout_stage_event").insert({
          admission_id: result.id,
          order_id: simultaneous[0].order_id,
          type: "gateway.order.inventory_reserved.v1",
        });
        await trx("gateway_checkout_preparation")
          .where({ admission_id: result.id })
          .update({ state: "prepared" });
        await trx("gateway_admission_accounting").insert({
          admission_id: result.id,
          order_id: simultaneous[0].order_id,
        });
      }),
      /Admission paid graph changed/,
    );
    assert.equal((await db("gateway_admission_accounting")).length, 0);
    assert.equal((await db("gateway_admission_inventory")).length, 0);
    // Exercise exhausted retry routing inside an outer rollback, without altering the
    // real job's remaining retry budget. Native order readback is read-only here.
    const rollbackReview = Error("rollback synthetic review proof");
    await assert.rejects(
      db.transaction(async (outer) => {
        await outer("gateway_checkout_preparation")
          .where({ admission_id: result.id })
          .update({
            attempts: 8,
            available_at: outer.raw("clock_timestamp()-interval '1 second'"),
          });
        const scope = {
          resolve: (key) =>
            key === ContainerRegistrationKeys.PG_CONNECTION
              ? outer
              : container.resolve(key),
        };
        assert.equal((await runCheckoutPreparation(scope)).phase, "review");
        assert.equal(
          (await outer("gateway_checkout_preparation").first()).failure_code,
          "retry_exhausted",
        );
        assert.equal((await runCheckoutPreparation(scope)).phase, "idle");
        throw rollbackReview;
      }),
      (e) => e === rollbackReview,
    );
    assert.equal(
      (await db("gateway_checkout_preparation").first()).state,
      "retry",
    );
    // A stale worker must not reserve inventory or acknowledge another worker's lease.
    await makeDue();
    const newerToken = "11111111-2222-4333-8444-555555555555";
    const nativeOrderService = container.resolve(Modules.ORDER);
    const stolenScope = {
      resolve: (key) =>
        key === Modules.ORDER
          ? {
              retrieveOrder: async (...args) => {
                await db("gateway_checkout_preparation")
                  .where({ admission_id: result.id })
                  .update({
                    lease_token: newerToken,
                    lease_until: db.raw(
                      "clock_timestamp()+interval '2 minutes'",
                    ),
                  });
                return nativeOrderService.retrieveOrder(...args);
              },
            }
          : container.resolve(key),
    };
    assert.equal(
      (await runCheckoutPreparation(stolenScope)).phase,
      "lease_lost",
    );
    assert.equal(
      (await db("gateway_checkout_preparation").first()).lease_token,
      newerToken,
    );
    assert.equal(
      (await db("reservation_item").where({ external_id: result.id })).length,
      0,
    );
    assert.equal((await db("gateway_checkout_stage_event")).length, 0);
    assert.equal((await tick()).phase, "idle");
    // Simulated dead worker: native order is already committed, its lease has expired.
    await db("gateway_checkout_preparation")
      .where({ admission_id: result.id })
      .update({
        state: "running",
        lease_token: randomBytes(16)
          .toString("hex")
          .replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, "$1-$2-$3-$4-$5"),
        lease_until: db.raw("clock_timestamp()-interval '1 second'"),
        available_at: db.raw("clock_timestamp()-interval '1 second'"),
      });
    const prepared = await Promise.all([tick(), tick()]);
    assert.equal(prepared.filter((x) => x.phase === "accounted").length, 1);
    assert.equal(
      prepared.find((x) => x.phase === "accounted").order_id,
      simultaneous[0].order_id,
    );
    assert.equal((await tick()).phase, "idle");
    assert.equal((await db("gateway_checkout_stage_event")).length, 1);
    assert.equal(
      (await db("gateway_checkout_preparation").first()).state,
      "prepared",
    );
    assert.equal(
      (await db("gateway_checkout_preparation").first()).attempts,
      6,
    );
    assert.equal((await db("order")).length, orderCount + 1);
    await assert.rejects(
      db("gateway_checkout_preparation")
        .where({ admission_id: result.id })
        .update({ location_id: "sloc_wrong" }),
      /Checkout preparation identity or terminal state protected/,
    );
    await assert.rejects(
      db("gateway_checkout_stage_event").delete(),
      /Checkout preparation history protected/,
    );
    const reserved = await Promise.all([reserveStock(), reserveStock()]);
    assert.equal(reserved[0].phase, "inventory_reserved");
    const holds = await db("reservation_item").where({
      external_id: result.id,
    });
    assert.equal(holds.length, 1);
    assert.equal(
      Number(
        (
          await db("inventory_level")
            .where({ inventory_item_id: inventoryItem.id })
            .first()
        ).reserved_quantity,
      ),
      Number(holds[0].quantity),
    );
    await assert.rejects(
      db("reservation_item").where({ id: holds[0].id }).delete(),
      /Initial admission inventory protected/,
    );
    await assert.rejects(
      db("reservation_item").where({ id: holds[0].id }).update({ quantity: 1 }),
      /Initial admission inventory protected/,
    );
    await assert.rejects(
      db("inventory_level")
        .where({ inventory_item_id: inventoryItem.id })
        .update({ reserved_quantity: 0 }),
      /Initial admission inventory level protected/,
    );
    await assert.rejects(
      db.raw("truncate reservation_item"),
      /Initial admission inventory protected/,
    );
    const account = () =>
      db.transaction(async (trx) => {
        await trx.raw(
          "set local lock_timeout='5s';set local statement_timeout='30s'",
        );
        return completePreparedAdmission(trx, result.id);
      });
    await assert.rejects(
      db.transaction(async (trx) => {
        await trx.raw(
          "alter table gateway_admission_accounting disable trigger gateway_accounting_begin",
        );
        await completePreparedAdmission(trx, result.id);
      }),
      /Native accounting guards unavailable/,
    );
    const accounted = await Promise.all([account(), account()]);
    assert.equal(accounted[0].phase, "accounted");
    assert.equal(accounted[0].order_id, accounted[1].order_id);
    assert.deepEqual(await account(), accounted[0]);
    const accounting = await db("gateway_admission_accounting")
      .where({ admission_id: result.id })
      .first();
    const nativePayment = await paymentService.retrievePayment(
      accounting.payment_id,
      { relations: ["captures"] },
    );
    assert.equal(Number(nativePayment.amount), 22);
    assert.equal(nativePayment.captures.length, 1);
    assert.equal(Number(nativePayment.captures[0].amount), 22);
    const paidCollection = await paymentService.retrievePaymentCollection(
      collection.id,
    );
    assert.equal(paidCollection.status, "completed");
    assert.equal(Number(paidCollection.captured_amount), 22);
    assert.equal(Number(paidCollection.authorized_amount), 22);
    const nativeOrder = await container
      .resolve(Modules.ORDER)
      .retrieveOrder(accounting.order_id, {
        relations: ["summary", "transactions"],
      });
    assert.equal(Number(nativeOrder.summary.paid_total), 22);
    assert.equal(Number(nativeOrder.summary.pending_difference), 0);
    assert.equal(nativeOrder.transactions.length, 1);
    const linked = await container
      .resolve(ContainerRegistrationKeys.QUERY)
      .graph({
        entity: "order",
        fields: [
          "id",
          "payment_collections.id",
          "payment_collections.status",
          "payment_collections.captured_amount",
        ],
        filters: { id: accounting.order_id },
      });
    assert.equal(linked.data.length, 1);
    assert.equal(linked.data[0].payment_collections.length, 1);
    assert.equal(linked.data[0].payment_collections[0].id, collection.id);
    assert.equal(linked.data[0].payment_collections[0].status, "completed");

    assert.ok((await cartService.retrieveCart(cart.id)).completed_at);
    assert.equal((await db("gateway_admission_paid_event")).length, 1);
    assert.equal(
      (await db("reservation_item").where({ external_id: result.id })).length,
      1,
    );
    assert.equal(
      (await materializeAdmissionOrder(container, result.id)).order_id,
      accounting.order_id,
    );
    await assert.rejects(
      db("cart").where({ id: cart.id }).update({ completed_at: null }),
      /Admission paid graph changed/,
    );
    await assert.rejects(
      db("cart")
        .where({ id: cart.id })
        .update({ email: "tamper@example.test" }),
      /Admission accounting changed frozen content/,
    );
    await assert.rejects(
      db("payment").where({ id: accounting.payment_id }).update({ amount: 1 }),
      /Admission native payment changed/,
    );
    await assert.rejects(
      db("capture").where({ id: accounting.capture_id }).delete(),
      /Admission native capture changed/,
    );
    await assert.rejects(
      db("payment_session")
        .where({ id: session })
        .update({ status: "canceled" }),
      /Admission paid graph changed/,
    );
    await assert.rejects(
      db("order_transaction").where({ id: accounting.transaction_id }).delete(),
      /Admission order transaction changed/,
    );
    await assert.rejects(
      db("order_transaction")
        .where({ id: accounting.transaction_id })
        .update({ amount: 44 }),
      /Admission order transaction changed/,
    );
    await assert.rejects(
      db("order_payment_collection")
        .where({ order_id: accounting.order_id })
        .delete(),
      /Admission order payment link changed/,
    );
    await assert.rejects(
      db("refund").insert({
        id: "ref_forbidden",
        payment_id: accounting.payment_id,
        amount: 22,
        raw_amount: JSON.stringify({ value: "22", precision: 20 }),
      }),
      /Admission accounting changed frozen content/,
    );
    await assert.rejects(
      db("order_summary")
        .where({ order_id: accounting.order_id })
        .update({
          totals: db.raw("jsonb_set(totals,'{paid_total}','44'::jsonb)"),
        }),
      /Admission order accounting summary changed/,
    );
    await assert.rejects(
      db("order_transaction").insert({
        id: "ordtrx_duplicate_forbidden",
        order_id: accounting.order_id,
        amount: 22,
        raw_amount: JSON.stringify({ value: "22", precision: 20 }),
        currency_code: "usd",
        reference: "capture",
        reference_id: accounting.capture_id,
      }),
      /Admission order transaction changed/,
    );
    await assert.rejects(
      db("gateway_admission_accounting")
        .where({ admission_id: result.id })
        .delete(),
      /Admission accounting history is append-only/,
    );
    await assert.rejects(
      db("gateway_admission_paid_event").delete(),
      /Admission accounting history is append-only/,
    );
    await assert.rejects(
      db.raw("truncate order_transaction"),
      /Admission accounting prevents truncate/,
    );
    await reconnectNativeWorker({
      admission_id: result.id,
      order_id: accounting.order_id,
      payment_id: accounting.payment_id,
    });
    const callsBeforeReceipt = calls;
    await require(resolve(dir, "owned-checkout.js")).ownedCheckoutStatus(
      container,
      cart.id,
      owner,
    );
    const receipt = await callHttp("/status");
    assert.equal(receipt.code, 200);
    assert.equal(receipt.body.status, "order");
    assert.equal(receipt.body.order.total, 22);
    assert.ok(!JSON.stringify(receipt.body).includes(accounting.order_id));
    assert.ok(
      !JSON.stringify(receipt.body).includes(
        "integration-synthetic@example.test",
      ),
    );
    assert.ok(!JSON.stringify(receipt.body).includes(owner.capability));
    assert.equal((await callHttp("/submit")).body.status, "order");
    assert.equal(
      (
        await callHttp("/status", undefined, {
          "x-checkout-owner": randomBytes(32).toString("hex"),
        })
      ).code,
      403,
    );
    assert.equal(
      calls,
      callsBeforeReceipt,
      "Replay/status must not reread or recharge provider",
    );
    await assert.rejects(
      db("gateway_checkout_owner").where({ cart_id: cart.id }).delete(),
      /Checkout ownership is immutable/,
    );
    await assert.rejects(
      db.raw("truncate gateway_checkout_owner"),
      /Checkout ownership is immutable/,
    );
    const drained = await changeInvoiceDrain(
      container,
      "user_synthetic",
      draining.revision,
      "finish",
      env.PAYMENT_INSTALLATION_ID,
    );
    assert.equal(drained.state, "disabled");
    assert.equal((await callHttp("/status")).body.status, "order");
    await assert.rejects(
      createVersionedInvoice(
        container,
        options,
        { session_id: "payses_afterDrain", amount: "22", currency_code: "usd" },
        env,
      ),
      /Admission connection version unavailable/,
    );
    assert.equal(invoicePosts, 1);
    assert.equal((await db("gateway_invoice_drain_audit")).length, 2);
    return {
      versioned_read_ignores_caller_credentials_and_transport: true,
      missing_vault_key_and_unapproved_states_refuse_before_network: true,
      connection_change_during_get_refuses_without_holding_network_locks: true,
      credential_reassignment_without_revision_during_get_refuses: true,
      admission_journal_update_delete_truncate_and_downgrade_refuse: true,
      settlement_provenance_expiry_tamper_and_lock_regressions: true,
      vault_invoice_creation_one_mock_post_with_immutable_config: true,
      existing_invoice_config_survives_drift_and_draining: true,
      drain_refuses_new_invoice_and_unresolved_obligations: true,
      guest_owner_capability_http_submit_and_receipt: true,
      customer_actor_binding_and_spoof_rejection: true,
      missing_owner_guard_refuses_checkout: true,
      http_unauthorized_and_body_tamper_refused_before_provider: true,
      native_cart_completed: true,
      separate_worker_accounting_replay_and_mutation_refusal: true,
      native_payment_capture_summary_and_cart_accounted: true,
      concurrent_accounting_replay_one_payment_capture_transaction: true,
      late_accounting_failure_rolls_back_all_native_effects: true,
      durable_admission_and_preparation_enqueue_atomic: true,
      durable_preparation_retry_and_expired_lease_recovery: true,
      atomic_inventory_stage_event_and_prepared_state: true,
      integrated_inventory_shortage_rollback_and_concurrent_retry: true,
      integrated_real_native_order_materialization: true,
      atomic_native_cart_order_link: true,
      late_native_failure_keeps_reservation_and_rolls_back_binding: true,
      concurrent_materializations_one_order: true,
      repeated_materialization_reads_same_order: true,
      separate_native_worker_freeze_enforced: true,
      postcommit_native_and_payment_writes_reject: true,
      append_only_durable_freeze_evidence: true,
      missing_native_guard_rolls_back_admission: true,
      unrelated_cart_update_succeeds: true,
      actual_native_cart_and_payment_rows: true,
      actual_vault_and_ledger_services: true,
      mocked_provider_get_only: true,
      committed_native_change_after_read_rejects: true,
      caller_abort_rolls_back_reservation: true,
      connection_disabled_after_provider_read_rejects: true,
      native_capture_to_versioned_journal_succeeds: true,
      duplicate_reservation_rejects: true,
      initial_native_payment_graph_mismatch_cases_reject: true,
      concurrent_native_session_writer_blocked: true,
      orders_dispatched: 1,
      checkout_completed: false,
      durable_native_freeze_installed: true,
      shopper_authentication_exercised: false,
      production_accepted: false,
    };
  } finally {
    if (httpServer) await new Promise((ok) => httpServer.close(ok));
    globalThis.fetch = oldFetch;
    for (const [key, value] of Object.entries(prior))
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
  }
};
