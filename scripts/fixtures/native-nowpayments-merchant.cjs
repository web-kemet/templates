// Real native container + routes + workers. Provider traffic is exclusively synthetic.
const assert = require("node:assert/strict");
const { randomBytes, createHmac } = require("node:crypto");
const {
  Modules,
  ContainerRegistrationKeys,
} = require("@medusajs/framework/utils");
module.exports = async function ({ container }) {
  const base = process.env.CHECKOUT_MERCHANT_MODULE_ROOT,
    lib = (name) => require(base + "/lib/" + name + ".js"),
    db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  const location = await container
    .resolve(Modules.STOCK_LOCATION)
    .createStockLocations({ name: "Synthetic crypto staging warehouse" });
  Object.assign(process.env, {
    NOWPAYMENTS_MERCHANT_CHECKOUT_ENABLED: "true",
    PAYMENT_CHECKOUT_STAGE: "isolated-staging",
    PAYMENT_BACKEND_ORIGIN: "https://api.example.test",
    REDIS_URL: "redis://synthetic-not-connected:6379",
    PAYMENT_CRYPTO_ASSET: "btc",
    PAYMENT_CRYPTO_FIAT_CURRENCIES: "usd",
    NOWPAYMENTS_CHECKOUT_STOCK_LOCATION_ID: location.id,
    NOWPAYMENTS_APPROVED_SHIPPING_COUNTRIES: "us",
    GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED: "true",
  });
  const { changeMerchantSelection, readMerchantSelection } = lib(
      "payment-connection/merchant-checkout",
    ),
    { changeNowpaymentsActivation, nowpaymentsPinnedCredentials } = lib(
      "payment-connection/nowpayments-activation",
    );
  const selected = await readMerchantSelection(container);
  await changeMerchantSelection(container, "user_synthetic", {
    operation: "disable",
    revision: selected.revision,
  });
  const old = await db("gateway_connection")
    .where({ id: "nowpayments" })
    .first();
  assert.equal(old.state, "disabled");
  const { saveConnectionDraft, checkConnectionMerchantRead } = lib(
    "payment-connection/repository",
  );
  const saved = await saveConnectionDraft(
    container,
    "user_synthetic",
    old.revision,
    "synthetic-merchant-nowpayments-api",
    "synthetic-merchant-nowpayments-ipn-secret-000000",
  );
  let posts = 0,
    reads = 0,
    settled = false;
  const requests = [],
    originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, request) => {
    requests.push({ url, method: request.method });
    if (url === "https://api.nowpayments.io/v1/merchant/coins")
      return Response.json({ currencies: ["btc"] });
    assert.equal(
      request.headers["x-api-key"],
      "synthetic-merchant-nowpayments-api",
    );
    if (url === "https://api.nowpayments.io/v1/invoice") {
      posts++;
      assert.equal(posts, 1);
      const b = JSON.parse(request.body);
      assert.equal(b.price_amount, 22);
      assert.equal(b.price_currency, "usd");
      assert.equal(
        b.ipn_callback_url,
        "https://api.example.test/integrations/nowpayments/ipn",
      );
      return Response.json({
        id: "90001",
        order_id: b.order_id,
        price_amount: 22,
        price_currency: "usd",
        invoice_url: "https://nowpayments.io/payment/?iid=90001",
      });
    }
    assert.equal(url, "https://api.nowpayments.io/v1/payment/90002");
    reads++;
    const attempt = await db("gateway_attempt")
      .where({ invoice_id: "90001" })
      .first();
    return Response.json({
      payment_id: "90002",
      invoice_id: "90001",
      order_id: attempt.reference,
      payment_status: settled ? "finished" : "confirming",
      price_amount: "22",
      price_currency: "usd",
      pay_currency: "btc",
      pay_amount: "0.001",
      actually_paid: settled ? "0.001" : "0",
    });
  };
  try {
    await assert.rejects(
      changeNowpaymentsActivation(
        container,
        "user_synthetic",
        saved.revision,
        "enable",
      ),
      /verification/,
    );
    const checked = await checkConnectionMerchantRead(
      container,
      "user_synthetic",
      saved.revision,
    );
    await db.raw(
      "alter table capture disable trigger gateway_native_freeze_check",
    );
    try {
      await assert.rejects(
        changeNowpaymentsActivation(
          container,
          "user_synthetic",
          checked.revision,
          "enable",
        ),
        /guards unavailable/,
      );
    } finally {
      await db.raw(
        "alter table capture enable trigger gateway_native_freeze_check",
      );
    }
    const enabled = await changeNowpaymentsActivation(
      container,
      "user_synthetic",
      checked.revision,
      "enable",
    );
    const issuedOptions = await lib(
      "payment-connection/nowpayments-activation",
    ).nowpaymentsMerchantOptions(container);
    await assert.rejects(
      lib("checkout-persistence/invoice-configuration").createVersionedInvoice(
        container,
        issuedOptions,
        {
          session_id: "payses_credentialRace",
          amount: 22,
          currency_code: "usd",
        },
        process.env,
        "gcv_staleSelectedVersion",
      ),
      /credential changed/,
    );
    assert.equal(posts, 0);
    assert.equal(
      (
        await db("gateway_invoice_configuration").where({
          session_id: "payses_credentialRace",
        })
      ).length,
      0,
    );
    const cs = await readMerchantSelection(container);
    await assert.rejects(
      changeMerchantSelection(container, "user_synthetic", {
        operation: "enable",
        gateway: "stripe",
        revision: cs.revision,
        draft_revision: (
          await db("merchant_gateway_draft")
            .where({ gateway: "stripe", environment: "test" })
            .first()
        ).revision,
      }),
      /Drain new crypto/,
    );
    const payments = container.resolve(Modules.PAYMENT),
      cartService = container.resolve(Modules.CART);
    const provider = payments.paymentProviderService_.retrieveProvider(
      "pp_nowpayments_nowpayments",
    );
    assert.equal(provider.constructor.identifier, "nowpayments");
    const channel = await container
      .resolve(Modules.SALES_CHANNEL)
      .createSalesChannels({ name: "Synthetic crypto channel" });
    await db("sales_channel_stock_location").insert({
      id: "scsl_merchantCrypto",
      sales_channel_id: channel.id,
      stock_location_id: location.id,
    });
    const product = await container.resolve(Modules.PRODUCT).createProducts({
      title: "Synthetic crypto item",
      handle: "synthetic-merchant-crypto",
      status: "published",
      variants: [
        { title: "Tracked", manage_inventory: true, allow_backorder: false },
      ],
    });
    const [variant] = await container
      .resolve(Modules.PRODUCT)
      .listProductVariants({ product_id: product.id });
    const inv = container.resolve(Modules.INVENTORY),
      item = await inv.createInventoryItems({
        sku: "synthetic-merchant-crypto",
        requires_shipping: true,
      });
    await inv.createInventoryLevels({
      inventory_item_id: item.id,
      location_id: location.id,
      stocked_quantity: 5,
    });
    await db("product_variant_inventory_item").insert({
      id: "pvii_merchantCrypto",
      variant_id: variant.id,
      inventory_item_id: item.id,
      required_quantity: 1,
    });
    await db("product_sales_channel").insert({
      id: "psc_merchantCrypto",
      product_id: product.id,
      sales_channel_id: channel.id,
    });
    const [region] = await container
      .resolve(Modules.REGION)
      .listRegions({ currency_code: "usd" });
    await container.resolve(ContainerRegistrationKeys.LINK).create({
      [Modules.REGION]: { region_id: region.id },
      [Modules.PAYMENT]: {
        payment_provider_id: "pp_nowpayments_nowpayments",
      },
    });
    const cart = await cartService.createCarts({
      region_id: region.id,
      sales_channel_id: channel.id,
      currency_code: "usd",
      email: "synthetic-crypto@example.test",
      shipping_address: {
        first_name: "Synthetic",
        last_name: "Crypto",
        address_1: "Test only",
        country_code: "us",
      },
      locale: "en",
    });
    const proof = {
      capability: randomBytes(32).toString("hex"),
      customerId: null,
    };
    await db.transaction((trx) =>
      lib("checkout-persistence/checkout-owner").bindNewCheckoutOwner(
        trx,
        cart.id,
        proof,
      ),
    );
    await cartService.addLineItems({
      cart_id: cart.id,
      title: product.title,
      variant_id: variant.id,
      product_id: product.id,
      quantity: 2,
      unit_price: 11,
      is_tax_inclusive: false,
      requires_shipping: true,
    });
    const fulfillment = container.resolve(Modules.FULFILLMENT);
    const profile = await fulfillment.createShippingProfiles({
      name: "Synthetic crypto profile",
      type: "default",
    });
    const set = await fulfillment.createFulfillmentSets({
      name: "Synthetic crypto set",
      type: "shipping",
      service_zones: [
        {
          name: "Synthetic US zone",
          geo_zones: [{ type: "country", country_code: "us" }],
        },
      ],
    });
    await container.resolve(ContainerRegistrationKeys.LINK).create({
      [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
      [Modules.FULFILLMENT]: { fulfillment_set_id: set.id },
    });
    const option = await fulfillment.createShippingOptions({
      name: "Synthetic crypto shipping",
      price_type: "flat",
      provider_id: "manual_manual",
      service_zone_id: set.service_zones[0].id,
      shipping_profile_id: profile.id,
      type: {
        label: "Synthetic",
        description: "Only isolated testing",
        code: "merchant-crypto",
      },
    });
    await db("product_shipping_profile").insert({
      id: "psp_merchantCrypto",
      product_id: product.id,
      shipping_profile_id: profile.id,
    });
    const pricing = container.resolve(Modules.PRICING);
    const productPrices = await pricing.createPriceSets({
      prices: [{ currency_code: "usd", amount: 11 }],
    });
    await db("product_variant_price_set").insert({
      id: "pvps_merchantCrypto",
      variant_id: variant.id,
      price_set_id: productPrices.id,
    });
    const shippingPrices = await pricing.createPriceSets({
      prices: [{ currency_code: "usd", amount: 0 }],
    });
    await db("shipping_option_price_set").insert({
      id: "sops_merchantCrypto",
      shipping_option_id: option.id,
      price_set_id: shippingPrices.id,
    });
    await cartService.addShippingMethods({
      cart_id: cart.id,
      name: option.name,
      shipping_option_id: option.id,
      amount: 0,
      is_tax_inclusive: false,
    });
    const query = container.resolve(ContainerRegistrationKeys.QUERY);
    const snapshotRead = async () =>
      JSON.parse(
        JSON.stringify(
          (
            await query.graph({
              entity: "cart",
              filters: { id: cart.id },
              fields: [
                "id",
                "email",
                "currency_code",
                "total",
                "subtotal",
                "tax_total",
                "shipping_total",
                "discount_total",
                "metadata",
                "shipping_address.*",
                "items.*",
                "shipping_methods.*",
                "promotions.*",
              ],
            })
          ).data[0],
        ),
      );
    let snapshot = await snapshotRead();
    const revision = lib("checkout-coordination").checkoutHash({
      email: snapshot.email || "",
      address: [
        "first_name",
        "last_name",
        "address_1",
        "address_2",
        "city",
        "postal_code",
        "country_code",
        "phone",
      ].map((k) => snapshot.shipping_address[k] || ""),
      items: snapshot.items
        .map((i) => [i.id, i.variant_id, i.quantity, i.unit_price])
        .sort(),
      codes: (snapshot.promotions || []).map((p) => p.code || p.id).sort(),
    });
    await cartService.updateCarts(cart.id, {
      metadata: { checkout_delivery_revision: revision },
    });
    snapshot = await snapshotRead();
    const input = {
      cart_id: cart.id,
      amount: 22,
      currency: "usd",
      delivery_revision: revision,
      price_revision:
        lib("checkout-pricing").checkoutDisplayedPriceRevision(snapshot),
    };
    const ownerHeaders = {
      "x-checkout-bridge": process.env.PAYMENT_CHECKOUT_BRIDGE_SECRET,
      "x-checkout-owner": proof.capability,
    };
    const handoffRoute = require(
      base + "/api/store/nowpayments/handoff/route.js",
    );
    assert.equal(
      (
        await call(handoffRoute, input, {
          ...ownerHeaders,
          "x-checkout-owner": "0".repeat(64),
        })
      ).code,
      403,
    );
    assert.equal(posts, 0);
    const hosted = await call(handoffRoute, input, ownerHeaders);
    assert.equal(hosted.code, 200);

    assert.equal(
      hosted.checkout_url,
      "https://nowpayments.io/payment/?iid=90001",
    );
    const replayed = await call(handoffRoute, input, ownerHeaders);
    assert.equal(replayed.checkout_url, hosted.checkout_url);
    assert.equal(posts, 1);
    const link = await db("cart_payment_collection")
      .where({ cart_id: cart.id })
      .first();
    const session = await db("payment_session")
      .where({ payment_collection_id: link.payment_collection_id })
      .first();
    assert.equal(posts, 1);
    assert.equal(
      session.data.checkout_url,
      "https://nowpayments.io/payment/?iid=90001",
    );
    const attempt = await db("gateway_attempt")
        .where({ session_id: session.id })
        .first(),
      pin = await nowpaymentsPinnedCredentials(container, session.id);
    async function call(route, body, headers = {}) {
      let code = 200,
        result;
      const response = {
        setHeader() {},
        status(v) {
          code = v;
          return this;
        },
        json(v) {
          result = v;
          return this;
        },
      };
      await route.POST(
        { body, headers, scope: container, auth_context: {} },
        response,
      );
      return { ...result, code };
    }
    const completion = require(
        base + "/api/store/nowpayments/native-complete/route.js",
      ),
      status = require(base + "/api/store/nowpayments/native-status/route.js"),
      ipn = require(base + "/api/integrations/nowpayments/ipn/route.js");
    assert.equal(
      (
        await call(
          completion,
          { cart_id: cart.id },
          { ...ownerHeaders, "x-checkout-owner": "0".repeat(64) },
        )
      ).code,
      403,
    );
    assert.equal(reads, 0);
    assert.equal(
      (await call(completion, { cart_id: cart.id }, ownerHeaders)).status,
      "pending",
    );
    const recovery = lib("payment-connection/nowpayments-recovery"),
      recoveryRevision = lib("nowpayments-recovery").invoiceRecoveryRevision(
        attempt,
      );
    await assert.rejects(
      recovery.recoverMerchantNowpayments(container, "user_synthetic", {
        attempt_id: attempt.id,
        payment_id: "99999",
        revision: recoveryRevision,
      }),
    );
    assert.equal(
      (
        await recovery.recoverMerchantNowpayments(container, "user_synthetic", {
          attempt_id: attempt.id,
          payment_id: "90002",
          revision: recoveryRevision,
        })
      ).recovered,
      true,
    );
    assert.equal(
      (
        await db("gateway_nowpayments_recovery").where({
          attempt_id: attempt.id,
        })
      ).length,
      1,
    );
    const drain = await changeNowpaymentsActivation(
      container,
      "user_synthetic",
      enabled.revision,
      "start_drain",
    );
    const selectionAfterDrain = await readMerchantSelection(container);
    await changeMerchantSelection(container, "user_synthetic", {
      operation: "enable",
      gateway: "stripe",
      revision: selectionAfterDrain.revision,
      draft_revision: (
        await db("merchant_gateway_draft")
          .where({ gateway: "stripe", environment: "test" })
          .first()
      ).revision,
    });
    process.env.PAYMENT_CRYPTO_ASSET = "eth"; // Existing invoices must retain btc/config and old account.
    assert.equal(
      (await nowpaymentsPinnedCredentials(container, session.id)).options
        .payCurrency,
      "btc",
    );
    await assert.rejects(
      provider.initiatePayment({
        amount: 22,
        currency_code: "usd",
        data: { session_id: "payses_noNewCrypto" },
      }),
      /unavailable/,
    );
    assert.equal(posts, 1);
    await assert.rejects(
      changeNowpaymentsActivation(
        container,
        "user_synthetic",
        drain.revision,
        "finish_drain",
      ),
      /unresolved/,
    );
    const payload = {
      payment_id: "90002",
      invoice_id: "90001",
      order_id: attempt.reference,
      payment_status: "confirming",
      price_amount: 22,
      price_currency: "usd",
      pay_currency: "btc",
      pay_amount: "0.001",
      actually_paid: "0",
    };
    const sorted = Object.fromEntries(
      Object.keys(payload)
        .sort()
        .map((k) => [k, payload[k]]),
    );
    const signature = createHmac("sha512", pin.ipnSecret)
      .update(JSON.stringify(sorted))
      .digest("hex");
    assert.equal(
      (await call(ipn, payload, { "x-nowpayments-sig": "0".repeat(128) })).code,
      409,
    );
    assert.equal(
      (await call(ipn, payload, { "x-nowpayments-sig": signature })).code,
      202,
    );
    assert.equal(
      (await call(ipn, payload, { "x-nowpayments-sig": signature })).code,
      202,
    );
    assert.equal(
      (await db("gateway_notification").where({ attempt_id: attempt.id }))
        .length,
      1,
    );
    assert.equal(
      (await call(completion, { cart_id: cart.id }, ownerHeaders)).status,
      "pending",
    );
    await require(base + "/jobs/nowpayments-reconcile.js").default(container);
    assert.equal(
      (
        await db("gateway_observation").where({
          binding_id: (
            await db("gateway_payment_binding")
              .where({ attempt_id: attempt.id })
              .first()
          ).id,
        })
      ).length,
      1,
    );
    settled = true;
    const beforeOrders = (await db("order").count("* as n").first()).n;
    const queued = await call(completion, { cart_id: cart.id }, ownerHeaders);
    assert.equal(queued.status, "pending");
    await require(base + "/jobs/native-checkout-preparation.js").default(
      container,
    );
    const worked = await db("gateway_checkout_preparation")
      .orderBy("created_at", "desc")
      .first();
    assert.ok(worked, JSON.stringify(worked));
    const receipt = await call(status, { cart_id: cart.id }, ownerHeaders);
    assert.equal(receipt.status, "order", JSON.stringify({ receipt, worked }));
    assert.equal(
      (await call(completion, { cart_id: cart.id }, ownerHeaders)).status,
      "order",
    );
    assert.equal(
      Number((await db("order").count("* as n").first()).n),
      Number(beforeOrders) + 1,
    );
    assert.equal(posts, 1);
    // Full native paid order -> atomic manual warehouse shipment (synthetic provider only).
    process.env.MERCHANT_ORDER_OPERATIONS_ENABLED = "true";
    process.env.MERCHANT_MANUAL_DISPATCH_ENABLED = "true";
    const { installManualDispatchGuards } = lib(
      "order-operations/manual-dispatch-guards",
    );
    await db.transaction((trx) => installManualDispatchGuards(trx));
    const { readOrderOperations } = lib("order-operations/service");
    const { dispatchPaidOrder } = lib("order-operations/manual-dispatch");
    const paid = await db("gateway_admission_accounting")
      .where({ admission_id: worked.admission_id })
      .first();
    assert.ok(paid);
    // Real guarded paid-order source -> the same Brevo dispatcher (synthetic transport only).
    const beforeMailFetch = globalThis.fetch;
    const emailEnv = {
      MERCHANT_EMAIL_PROVIDER: "brevo",
      ORDER_EMAIL_ENABLED: "true",
      MERCHANT_TEST_CHECKOUT_ENABLED: "true",
      BREVO_API_KEY: "synthetic-native-email-only",
      MERCHANT_EMAIL_FROM: "sender@example.test",
      ORDER_EMAIL_STORE_NAME: "Native synthetic store",
      ORDER_EMAIL_START_AT: "2020-01-01T00:00:00.000Z",
    };
    const previousEmailEnv = Object.fromEntries(
      Object.keys(emailEnv).map((k) => [k, process.env[k]]),
    );
    Object.assign(process.env, emailEnv);
    try {
      const { dispatchPaidOrderEmail } = lib("order-email/dispatch");
      let emailCalls = 0;
      const mailTransport = async (url, options) => {
        assert.equal(url, "https://api.brevo.com/v3/smtp/email");
        assert.ok(
          await db("merchant_order_email").where({ state: "unknown" }).first(),
        );
        const body = JSON.parse(options.body);
        assert.ok(body.textContent.includes("Original payment recorded:"));
        emailCalls++;
        return new Response("{}", { status: 201 });
      };
      globalThis.fetch = mailTransport;
      for (let n = 0; n < 100; n++) {
        const sent = await dispatchPaidOrderEmail(container);
        if (sent.state === "idle") break;
      }
      assert.equal(
        (
          await db("merchant_order_email")
            .where({ order_id: paid.order_id })
            .first()
        )?.state,
        "accepted",
      );
      const before = emailCalls;
      await dispatchPaidOrderEmail(container);
      assert.equal(emailCalls, before);
      assert.ok(emailCalls > 0);
      const nativeNotification = await db("notification")
        .where({ resource_id: paid.order_id })
        .first();
      assert.equal(nativeNotification.status, "success");
      assert.equal(nativeNotification.provider_id, "brevo");
      console.log(
        "Paid-admission Brevo receipt native acceptance PASS: real guarded quote/payment source, durable claim, synthetic acceptance, repeated tick no resend; no live email",
      );
    } finally {
      globalThis.fetch = beforeMailFetch;
      for (const [k, v] of Object.entries(previousEmailEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }

    async function verifyShipmentEmail(expectSent) {
      const settings = {
        ...emailEnv,
        ORDER_SHIPMENT_EMAIL_ENABLED: "true",
        ORDER_SHIPMENT_EMAIL_START_AT: "2020-01-01T00:00:00.000Z",
      };
      const before = Object.fromEntries(
          Object.keys(settings).map((k) => [k, process.env[k]]),
        ),
        originalFetch = globalThis.fetch;
      Object.assign(process.env, settings);
      let sent = 0;
      try {
        const { dispatchShipmentEmail } = lib("order-email/shipment");
        globalThis.fetch = async (url, options) => {
          assert.equal(url, "https://api.brevo.com/v3/smtp/email");
          const body = JSON.parse(options.body);
          assert.equal(body.subject, "Your order was marked as sent");
          assert.ok(
            await db("merchant_shipment_email")
              .where({ order_id: paid.order_id, state: "unknown" })
              .first(),
          );
          sent++;
          return new Response("{}", { status: 201 });
        };
        const result = await Promise.all([
          dispatchShipmentEmail(container),
          dispatchShipmentEmail(container),
        ]);
        assert.equal(sent, expectSent ? 1 : 0);
        assert.equal(
          result.filter((r) => r.state === "accepted").length,
          expectSent ? 1 : 0,
        );
        await dispatchShipmentEmail(container);
        assert.equal(sent, expectSent ? 1 : 0);
        if (expectSent) {
          const messages = await db("notification").where({
            resource_id: paid.order_id,
          });
          assert.equal(
            messages.filter(
              (m) => m.idempotency_key === `paid-receipt-v1:${paid.order_id}`,
            ).length,
            1,
          );
          assert.equal(
            messages.filter(
              (m) =>
                m.idempotency_key === `shipment-receipt-v1:${paid.order_id}` &&
                m.status === "success",
            ).length,
            1,
          );
          console.log(
            "Shipment notification native acceptance PASS: precommit rollback sends nothing; committed manual sent/stock fact -> Medusa provider -> one synthetic email, concurrent/repeated ticks no resend",
          );
        }
      } finally {
        globalThis.fetch = originalFetch;
        for (const [k, v] of Object.entries(before)) {
          if (v === undefined) delete process.env[k];
          else process.env[k] = v;
        }
      }
    }
    await require("./native-order-reviews.cjs").beforeFullDispatch({
      container,
      orderId: paid.order_id,
    });
    const view = (await readOrderOperations(container)).orders.find(
      (o) => o.order_id === paid.order_id,
    );
    assert.ok(view);
    const dispatchCommand = {
      command_id: "d".repeat(32),
      revision: view.revision,
    };
    const commitments = await db("gateway_admission_inventory").where({
      admission_id: paid.admission_id,
    });
    const beforeLevels = await Promise.all(
      commitments.map((c) =>
        db("inventory_level")
          .where({
            inventory_item_id: c.inventory_item_id,
            location_id: c.location_id,
          })
          .first(),
      ),
    );
    await assert.rejects(
      () =>
        dispatchPaidOrder(container, "user_synthetic", paid.order_id, {
          ...dispatchCommand,
          revision: "f".repeat(64),
        }),
      /Reload/,
    );
    await assert.rejects(
      db("reservation_item")
        .where({ id: commitments[0].reservation_id })
        .update({ deleted_at: new Date() }),
      /Admission reservation protected/,
    );
    // A journal row is not a bypass: committing it without ALL native effects is rejected.
    await assert.rejects(
      db("merchant_order_dispatch").insert({
        id: "forged",
        order_id: paid.order_id,
        actor_id: "user_synthetic",
        command_id: "f".repeat(32),
        revision: view.revision,
        created_at: new Date(),
        transaction_id: 0,
        effect: {},
      }),
      /Dispatch fulfillment changed/,
    );
    // Force a failure after all native writes, at COMMIT. No stock or fulfillment may survive.
    await db.raw(`create function synthetic_dispatch_crash() returns trigger language plpgsql as $$ begin raise exception 'synthetic precommit crash';end $$;
      create constraint trigger synthetic_dispatch_crash after insert on merchant_order_dispatch deferrable initially deferred for each row execute function synthetic_dispatch_crash()`);
    await assert.rejects(
      () =>
        dispatchPaidOrder(
          container,
          "user_synthetic",
          paid.order_id,
          dispatchCommand,
        ),
      /synthetic precommit crash/,
    );
    assert.equal(
      (await db("merchant_order_dispatch").where({ order_id: paid.order_id }))
        .length,
      0,
    );
    for (let i = 0; i < commitments.length; i++) {
      const level = await db("inventory_level")
        .where({ id: beforeLevels[i].id })
        .first();
      assert.equal(
        Number(level.stocked_quantity),
        Number(beforeLevels[i].stocked_quantity),
      );
      assert.equal(
        Number(level.reserved_quantity),
        Number(beforeLevels[i].reserved_quantity),
      );
    }
    await verifyShipmentEmail(false);
    await db.raw(
      "drop trigger synthetic_dispatch_crash on merchant_order_dispatch;drop function synthetic_dispatch_crash()",
    );
    const dispatches = await Promise.all(
      Array.from({ length: 3 }, () =>
        dispatchPaidOrder(
          container,
          "user_synthetic",
          paid.order_id,
          dispatchCommand,
        ),
      ),
    );
    assert.equal(dispatches.filter((r) => !r.replay).length, 1);
    const shipped = dispatches[0];
    assert.equal(shipped.state, "shipped");
    await verifyShipmentEmail(true);
    assert.equal(
      (await db("order_fulfillment").where({ order_id: paid.order_id })).length,
      1,
    );
    for (let i = 0; i < commitments.length; i++) {
      const level = await db("inventory_level")
        .where({ id: beforeLevels[i].id })
        .first();
      assert.equal(
        Number(level.stocked_quantity),
        Number(beforeLevels[i].stocked_quantity) -
          Number(commitments[i].quantity),
      );
      assert.equal(
        Number(level.reserved_quantity),
        Number(beforeLevels[i].reserved_quantity) -
          Number(commitments[i].quantity),
      );
      assert.ok(
        (
          await db("reservation_item")
            .where({ id: commitments[i].reservation_id })
            .first()
        ).deleted_at,
      );
    }
    const afterDispatch = (await readOrderOperations(container)).orders.find(
      (o) => o.order_id === paid.order_id,
    );
    assert.equal(afterDispatch.lifecycle_state, "shipped");
    await assert.rejects(
      () =>
        dispatchPaidOrder(container, "user_synthetic", paid.order_id, {
          ...dispatchCommand,
          command_id: "e".repeat(32),
        }),
      /already dispatched/,
    );
    await assert.rejects(
      db("order_item")
        .where({ order_id: paid.order_id })
        .update({ shipped_quantity: 0 }),
      /Dispatch order counters changed/,
    );
    await assert.rejects(
      db("fulfillment")
        .where({ id: shipped.fulfillment_id })
        .update({ canceled_at: new Date() }),
      /Dispatch fulfillment changed/,
    );
    await assert.rejects(
      db("merchant_order_dispatch").where({ order_id: paid.order_id }).delete(),
      /append-only/,
    );
    await assert.rejects(
      db("order").where({ id: paid.order_id }).update({ status: "canceled" }),
      /Dispatched order status changed/,
    );
    assert.equal(
      (await call(status, { cart_id: cart.id }, ownerHeaders)).status,
      "order",
    );
    assert.equal(posts, 1);
    console.log(
      "Manual dispatch native acceptance PASS: paid -> precommit crash rollback -> concurrent replay -> one native shipped fulfillment and exact stock/reservation effects; no extra payment/provider call",
    );
    await require("./native-order-delivery.cjs")({
      container,
      orderId: paid.order_id,
    });
    await require("./native-partial-dispatch.cjs")({ container });
    const finished = await changeNowpaymentsActivation(
      container,
      "user_synthetic",
      drain.revision,
      "finish_drain",
    );
    assert.equal(finished.state, "disabled");
    assert.equal(
      (await call(status, { cart_id: cart.id }, ownerHeaders)).status,
      "order",
    );
    for (const table of [
      "gateway_nowpayments_activation",
      "gateway_nowpayments_recovery",
    ]) {
      await assert.rejects(db(table).delete(), /append-only/);
      await assert.rejects(db.raw(`truncate ${table}`), /append-only/);
    }
    console.log(
      "NOWPayments merchant native acceptance PASS: saved-account activation -> native invoice -> duplicate IPN -> pending -> drain -> fresh settlement -> queued native worker -> one accounted order -> receipt replay; synthetic provider only",
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
};
