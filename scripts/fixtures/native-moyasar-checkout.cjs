// Disposable native Medusa workflow acceptance with installed official Moyasar and stubbed SDK I/O.
const assert = require("node:assert/strict");
const { Modules } = require("@medusajs/framework/utils");
const {
  createRegionsWorkflow,
  createPaymentCollectionForCartWorkflow,
  createPaymentSessionsWorkflow,
  completeCartWorkflow,
  capturePaymentWorkflow,
  refundPaymentWorkflow,
} = require("@medusajs/medusa/core-flows");
module.exports = async function ({ container, db }) {
  assert.equal(process.env.CHECKOUT_NATIVE_PROBE_DIR, process.cwd());
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  const payments = container.resolve(Modules.PAYMENT),
    cartService = container.resolve(Modules.CART);
  const provider =
    payments.paymentProviderService_.retrieveProvider("pp_moyasar_moyasar");
  assert.equal(provider.constructor.identifier, "moyasar");
  const client = provider.client_;
  const original = {
    create: client.createPaymentIntent,
    retrieve: client.retrievePayment,
    capture: client.capturePayment,
    refund: client.refundPayment,
  };
  let creates = 0,
    reads = 0,
    captures = 0,
    refunds = 0,
    status = "initiated",
    refunded = 0,
    nativeSessionId,
    expectedPaymentId;
  client.createPaymentIntent = async (body) => {
    creates++;
    assert.equal(body.amount, 2200);
    assert.equal(body.currency, "SAR");
    assert.equal(
      body.callback_url,
      "https://store.example.test/en/moyasar-return",
    );
    return {
      id: "intent_nativeMoyasar",
      amount: 2200,
      currency: "SAR",
      client_secret: "synthetic_native_intent_secret",
      status: "created",
      created_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + 3600000).toISOString(),
    };
  };
  const current = () => ({
    id: expectedPaymentId,
    status,
    amount: 2200,
    currency: "SAR",
    refunded,
    captured: status === "captured" || status === "refunded" ? 2200 : 0,
    metadata: { medusa_session_id: nativeSessionId },
    source: { type: "creditcard" },
    created_at: new Date().toISOString(),
  });
  client.retrievePayment = async (id) => {
    reads++;
    assert.equal(id, expectedPaymentId);
    return current();
  };
  client.capturePayment = async (id) => {
    assert.equal(id, expectedPaymentId);
    captures++;
    status = "captured";
    return current();
  };
  client.refundPayment = async (id, amount) => {
    assert.equal(id, expectedPaymentId);
    assert.equal(amount, 550);
    refunds++;
    refunded = amount;
    status = "refunded";
    return current();
  };
  try {
    const { result: regions } = await createRegionsWorkflow(container).run({
      input: {
        regions: [
          {
            name: "Synthetic native Moyasar",
            currency_code: "sar",
            countries: ["sa"],
            automatic_taxes: false,
            payment_providers: ["pp_moyasar_moyasar"],
          },
        ],
      },
    });
    const channel = await container
      .resolve(Modules.SALES_CHANNEL)
      .createSalesChannels({ name: "Synthetic Moyasar channel" });
    const product = await container.resolve(Modules.PRODUCT).createProducts({
      title: "Synthetic native Moyasar item",
      handle: "native-moyasar-synthetic",
      status: "published",
      variants: [{ title: "Synthetic", manage_inventory: false }],
    });
    const [variant] = await container
      .resolve(Modules.PRODUCT)
      .listProductVariants({ product_id: product.id });
    await db("product_sales_channel").insert({
      id: "psc_moyasarSynthetic",
      product_id: product.id,
      sales_channel_id: channel.id,
    });
    const cart = await cartService.createCarts({
      region_id: regions[0].id,
      sales_channel_id: channel.id,
      currency_code: "sar",
      email: "native-moyasar@example.test",
      shipping_address: {
        first_name: "Synthetic",
        last_name: "Customer",
        address_1: "Test only",
        country_code: "sa",
      },
    });
    await cartService.addLineItems({
      cart_id: cart.id,
      title: "Synthetic native Moyasar item",
      variant_id: variant.id,
      product_id: product.id,
      quantity: 2,
      unit_price: 11,
      is_tax_inclusive: false,
      requires_shipping: false,
    });
    await createPaymentCollectionForCartWorkflow(container).run({
      input: { cart_id: cart.id },
    });
    const link = await db("cart_payment_collection")
      .where({ cart_id: cart.id })
      .first();
    assert.ok(link);
    await createPaymentSessionsWorkflow(container).run({
      input: {
        payment_collection_id: link.payment_collection_id,
        provider_id: "pp_moyasar_moyasar",
      },
    });
    assert.equal(creates, 1);
    const session = await db("payment_session")
      .where({ payment_collection_id: link.payment_collection_id })
      .first();
    nativeSessionId = session.id;
    expectedPaymentId = session.data.payment_id;
    assert.equal(session.id, session.data.session_id);
    assert.equal(String(session.amount), "22");
    const failed = await completeCartWorkflow(container).run({
      input: { id: cart.id },
      throwOnError: false,
    });
    assert.ok(failed.errors.length > 0);
    assert.equal(
      (
        await db("order_cart")
          .where({ cart_id: cart.id })
          .whereNull("deleted_at")
      ).length,
      0,
    );
    // Only provider retrieval changing to a bank-authorized state permits native completion.
    status = "authorized";
    const { result: order } = await completeCartWorkflow(container).run({
      input: { id: cart.id },
    });
    assert.ok(order.id);
    assert.equal(
      (
        await db("order_cart")
          .where({ cart_id: cart.id })
          .whereNull("deleted_at")
      ).length,
      1,
    );
    const replay = await completeCartWorkflow(container).run({
      input: { id: cart.id },
    });
    assert.equal(replay.result.id, order.id);
    assert.equal(creates, 1);
    const payment = await db("payment")
      .where({ payment_session_id: session.id })
      .first();
    assert.ok(payment);
    await require("./native-captured-email.cjs")({
      container,
      db,
      orderId: order.id,
      expected: false,
    });
    await capturePaymentWorkflow(container).run({
      input: { payment_id: payment.id },
    });
    assert.equal(captures, 1);
    assert.equal(
      (await db("capture").where({ payment_id: payment.id })).length,
      1,
    );
    await require("./native-captured-email.cjs")({
      container,
      db,
      orderId: order.id,
    });
    await refundPaymentWorkflow(container).run({
      input: {
        payment_id: payment.id,
        amount: 5.5,
        idempotency_key: "native-moyasar-refund-synthetic",
      },
    });
    assert.equal(refunds, 1);
    assert.equal(
      (await db("refund").where({ payment_id: payment.id })).length,
      1,
    );
    assert.ok(reads >= 2);
    return {
      official_derived_provider: true,
      native_cart_payment_session: true,
      unpaid_completion_refused: true,
      native_order_and_replay: true,
      native_capture_and_partial_refund: true,
      provider_network: "stubbed",
    };
  } finally {
    client.createPaymentIntent = original.create;
    client.retrievePayment = original.retrieve;
    client.capturePayment = original.capture;
    client.refundPayment = original.refund;
  }
};
