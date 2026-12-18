// Disposable native Medusa workflow acceptance; iyzico API transport is stubbed.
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
    payments.paymentProviderService_.retrieveProvider("pp_iyzico_iyzico");
  assert.equal(provider.constructor.identifier, "iyzico");
  const client = provider.client_;
  const original = {
    initialize: client.initialize,
    retrieve: client.retrieve,
    refund: client.refund,
  };
  let refundCalls = 0;
  client.refund = async (input) => {
    refundCalls++;
    assert.equal(input.amount, "5.50");
    assert.equal(input.payment_id, "synthetic_payment");
    return {
      reference: input.reference,
      payment_id: input.payment_id,
      amount_minor: "550",
      currency: "TRY",
    };
  };
  let creates = 0,
    reads = 0,
    settled = false;
  client.initialize = async (input) => {
    creates++;
    assert.equal(input.amount, "22.00");
    assert.equal(input.currency, "TRY");
    return {
      token: "native_synthetic_token",
      reference: input.reference,
      basket_id: input.basketId,
      amount_minor: "2200",
      currency: "TRY",
      checkout_url:
        "https://sandbox-cpp.iyzipay.com/?token=native_synthetic_token",
    };
  };
  client.retrieve = async (binding) => {
    reads++;
    return {
      ...binding,
      payment_id: "synthetic_payment",
      status: "SUCCESS",
      fraud_status: settled ? 1 : 0,
      settled,
    };
  };
  try {
    const { result: regions } = await createRegionsWorkflow(container).run({
      input: {
        regions: [
          {
            name: "Synthetic native iyzico",
            currency_code: "try",
            countries: ["tr"],
            automatic_taxes: false,
            payment_providers: ["pp_iyzico_iyzico"],
          },
        ],
      },
    });
    const channel = await container
      .resolve(Modules.SALES_CHANNEL)
      .createSalesChannels({ name: "Synthetic iyzico channel" });
    const product = await container.resolve(Modules.PRODUCT).createProducts({
      title: "Synthetic native iyzico item",
      handle: "native-iyzico-synthetic",
      status: "published",
      variants: [{ title: "Synthetic", manage_inventory: false }],
    });
    const [variant] = await container
      .resolve(Modules.PRODUCT)
      .listProductVariants({ product_id: product.id });
    await db("product_sales_channel").insert({
      id: "psc_iyzicoSynthetic",
      product_id: product.id,
      sales_channel_id: channel.id,
    });
    const cart = await cartService.createCarts({
      region_id: regions[0].id,
      sales_channel_id: channel.id,
      currency_code: "try",
      email: "native-iyzico@example.test",
      shipping_address: {
        first_name: "Synthetic",
        last_name: "Customer",
        address_1: "Test only",
        country_code: "tr",
        city: "Istanbul",
        postal_code: "34000",
      },
    });
    await cartService.addLineItems({
      cart_id: cart.id,
      title: "Synthetic native iyzico item",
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
        provider_id: "pp_iyzico_iyzico",
      },
    });
    assert.equal(creates, 0);
    let session = await db("payment_session")
      .where({ payment_collection_id: link.payment_collection_id })
      .first();
    assert.equal(session.data.stage, "awaiting_details");
    const { data: carts } = await container.resolve("query").graph({
      entity: "cart",
      filters: { id: cart.id },
      fields: [
        "id",
        "currency_code",
        "total",
        "shipping_total",
        "email",
        "customer_id",
        "completed_at",
        "shipping_address.*",
        "billing_address.*",
        "region.countries.*",
        "items.*",
      ],
    });
    assert.equal(carts.length, 1);
    const signed = {
      ...session.data,
      ...require(
        process.env.CHECKOUT_IYZICO_PROJECTION_MODULE,
      ).nativeIyzicoProjection(
        carts[0],
        session,
        {
          identityNumber: "11111111111",
          trustedIp: "192.0.2.1",
          billingSameAsShipping: true,
        },
        "synthetic-independent-iyzico-binding-secret",
      ),
    };
    const simultaneous = await Promise.allSettled(
      [1, 2].map(() =>
        payments.updatePaymentSession({
          id: session.id,
          amount: 22,
          currency_code: "try",
          data: signed,
        }),
      ),
    );
    assert.ok(simultaneous.some((result) => result.status === "fulfilled"));
    assert.equal(creates, 1);
    session = await db("payment_session").where({ id: session.id }).first();
    assert.equal(session.data.stage, "ready");
    assert.equal(creates, 1);
    // Replay of the pre-initialization projection recovers ready data, never a second form.
    await payments.updatePaymentSession({
      id: session.id,
      amount: 22,
      currency_code: "try",
      data: signed,
    });
    assert.equal(creates, 1);
    assert.equal(
      (await db("iyzico_checkout_attempt").where({ session_id: session.id }))
        .length,
      1,
    );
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
    settled = true;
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
    // Checkout Form is auto-captured: native accounting must contain one capture.
    assert.ok(payment.captured_at);
    assert.equal(
      (await db("capture").where({ payment_id: payment.id })).length,
      1,
    );
    await require("./native-captured-email.cjs")({
      container,
      db,
      orderId: order.id,
    });
    const refundInput = {
      payment_id: payment.id,
      amount: 5.5,
      idempotency_key: "synthetic-iyzico-refund-one",
    };
    await refundPaymentWorkflow(container).run({ input: refundInput });
    await refundPaymentWorkflow(container).run({ input: refundInput });
    assert.equal(refundCalls, 1);
    assert.equal(
      (
        await db("refund")
          .where({ payment_id: payment.id })
          .whereNull("deleted_at")
      ).length,
      1,
    );
    const second = await refundPaymentWorkflow(container).run({
      input: {
        ...refundInput,
        amount: 1,
        idempotency_key: "synthetic-iyzico-refund-two",
      },
      throwOnError: false,
    });
    assert.ok(second.errors.length > 0);
    assert.equal(refundCalls, 1);
    assert.equal(
      (
        await db("refund")
          .where({ payment_id: payment.id })
          .whereNull("deleted_at")
      ).length,
      1,
    );
    await assert.rejects(
      db("iyzico_refund_attempt").where({ session_id: session.id }).delete(),
      /cannot be removed/,
    );
    await assert.rejects(
      db("iyzico_refund_attempt")
        .where({ session_id: session.id })
        .update({ state: "creating", receipt: null }),
      /transition is not allowed/,
    );
    await assert.rejects(
      db("iyzico_checkout_attempt")
        .where({ session_id: session.id })
        .update({ state: "creating", session_data: null }),
      /transition is not allowed/,
    );
    await assert.rejects(
      db("iyzico_checkout_attempt")
        .where({ session_id: session.id })
        .update({ request_hash: "0".repeat(64) }),
      /transition is not allowed/,
    );
    // Durable attempt evidence is not deletable, even after a successful order.
    await assert.rejects(
      db("iyzico_checkout_attempt").where({ session_id: session.id }).delete(),
      /cannot be removed/,
    );
    assert.ok(reads >= 2);
    return {
      custom_provider_with_verified_transport: true,
      native_cart_payment_session: true,
      unpaid_completion_refused: true,
      native_order_and_replay: true,
      native_auto_capture: true,
      native_partial_refund_and_replay: true,
      additional_refund_blocked: true,
      durable_initialization_replay: true,
      provider_network: "stubbed",
    };
  } finally {
    client.initialize = original.initialize;
    client.retrieve = original.retrieve;
    client.refund = original.refund;
  }
};
