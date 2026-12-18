// Disposable native Medusa workflow acceptance with installed official Stripe and stubbed SDK I/O.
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
    payments.paymentProviderService_.retrieveProvider("pp_stripe_stripe");
  assert.equal(provider.constructor.identifier, "stripe");
  const sdk = provider.stripe_,
    original = {
      create: sdk.paymentIntents.create,
      retrieve: sdk.paymentIntents.retrieve,
      capture: sdk.paymentIntents.capture,
      cancel: sdk.paymentIntents.cancel,
      refund: sdk.refunds.create,
    };
  let intent,
    creates = 0,
    reads = 0,
    captures = 0,
    refunds = 0;
  sdk.paymentIntents.create = async (body, options) => {
    creates++;
    assert.equal(body.amount, 2200);
    assert.equal(body.currency, "usd");
    assert.equal(options.idempotencyKey, body.metadata.session_id);
    intent = {
      id: "pi_nativeSynthetic",
      client_secret: "pi_nativeSynthetic_secret_synthetic",
      status: "requires_payment_method",
      amount: body.amount,
      currency: body.currency,
      metadata: body.metadata,
      livemode: false,
    };
    return { ...intent };
  };
  sdk.paymentIntents.retrieve = async (id) => {
    assert.equal(id, intent.id);
    reads++;
    return { ...intent };
  };
  sdk.paymentIntents.capture = async (id, _body, options) => {
    assert.equal(id, intent.id);
    assert.ok(options.idempotencyKey);
    captures++;
    intent.status = "succeeded";
    return { ...intent };
  };
  sdk.refunds.create = async (body, options) => {
    assert.equal(body.payment_intent, intent.id);
    assert.equal(body.amount, 550);
    assert.ok(options.idempotencyKey);
    refunds++;
    return { id: "re_nativeSynthetic", amount: 550 };
  };
  sdk.paymentIntents.cancel = async () => {
    throw Error("Native test must not delete/replace the payable session");
  };
  try {
    const { result: regions } = await createRegionsWorkflow(container).run({
      input: {
        regions: [
          {
            name: "Synthetic native Stripe",
            currency_code: "usd",
            countries: ["us"],
            automatic_taxes: false,
            payment_providers: ["pp_stripe_stripe"],
          },
        ],
      },
    });
    const channel = await container
      .resolve(Modules.SALES_CHANNEL)
      .createSalesChannels({ name: "Synthetic Stripe channel" });
    const product = await container.resolve(Modules.PRODUCT).createProducts({
      title: "Synthetic native Stripe item",
      handle: "native-stripe-synthetic",
      status: "published",
      variants: [{ title: "Synthetic", manage_inventory: false }],
    });
    const [variant] = await container
      .resolve(Modules.PRODUCT)
      .listProductVariants({ product_id: product.id });
    await db("product_sales_channel").insert({
      id: "psc_stripeSynthetic",
      product_id: product.id,
      sales_channel_id: channel.id,
    });
    const cart = await cartService.createCarts({
      region_id: regions[0].id,
      sales_channel_id: channel.id,
      currency_code: "usd",
      email: "native-stripe@example.test",
      shipping_address: {
        first_name: "Synthetic",
        last_name: "Customer",
        address_1: "Test only",
        country_code: "us",
      },
    });
    await cartService.addLineItems({
      cart_id: cart.id,
      title: "Synthetic native Stripe item",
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
        provider_id: "pp_stripe_stripe",
      },
    });
    assert.equal(creates, 1);
    const session = await db("payment_session")
      .where({ payment_collection_id: link.payment_collection_id })
      .first();
    assert.equal(session.id, intent.metadata.session_id);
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
    intent.status = "requires_capture";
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
        idempotency_key: "native-stripe-refund-synthetic",
      },
    });
    assert.equal(refunds, 1);
    assert.equal(
      (await db("refund").where({ payment_id: payment.id })).length,
      1,
    );
    assert.ok(reads >= 2);
    return {
      official_provider: true,
      native_cart_payment_session: true,
      unpaid_completion_refused: true,
      native_order_and_replay: true,
      native_capture_and_partial_refund: true,
      provider_network: "stubbed",
    };
  } finally {
    sdk.paymentIntents.create = original.create;
    sdk.paymentIntents.retrieve = original.retrieve;
    sdk.paymentIntents.capture = original.capture;
    sdk.paymentIntents.cancel = original.cancel;
    sdk.refunds.create = original.refund;
  }
};
