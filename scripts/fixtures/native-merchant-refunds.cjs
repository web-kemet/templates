// Real native Medusa 2.23.2 accounting, signed merchant wrapper. All provider I/O synthetic.
const assert = require("node:assert/strict");
const {
  Modules,
  ContainerRegistrationKeys,
} = require("@medusajs/framework/utils");
const {
  createPaymentCollectionForCartWorkflow,
  createPaymentSessionsWorkflow,
  completeCartWorkflow,
  capturePaymentWorkflow,
} = require("@medusajs/medusa/core-flows");
module.exports = async function ({ container }) {
  const base = process.env.CHECKOUT_MERCHANT_MODULE_ROOT,
    lib = (n) => require(base + "/lib/" + n + ".js"),
    db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  Object.assign(process.env, {
    MERCHANT_ORDER_OPERATIONS_ENABLED: "true",
    MERCHANT_ORDER_REFUNDS_ENABLED: "true",
    MERCHANT_TEST_CHECKOUT_ENABLED: "true",
    PAYMENT_CHECKOUT_STAGE: "isolated-staging",
  });
  await db.transaction((trx) =>
    lib("order-operations/refund-guards").installRefundGuards(trx),
  );
  const priorPartial = await db("merchant_partial_dispatch")
    .select("*")
    .orderBy("sequence");
  await db.transaction((trx) =>
    lib(
      "order-operations/conventional-shipping-guards",
    ).installConventionalShippingGuards(trx),
  );
  assert.deepEqual(
    await db("merchant_partial_dispatch").select("*").orderBy("sequence"),
    priorPartial,
  );
  const { admitOrderRefund, reconcileOrderRefund, readNativeRefundOrders } =
    lib("order-operations/refund");
  const payments = container.resolve(Modules.PAYMENT),
    cartService = container.resolve(Modules.CART),
    adapter =
      payments.paymentProviderService_.retrieveProvider("pp_stripe_stripe");
  const factory = adapter.createProvider.bind(adapter),
    oldFetch = globalThis.fetch;
  const intents = new Map(),
    remoteRefunds = new Map();
  let posts = 0,
    reads = 0,
    loseResponse = false,
    failRead = false;
  adapter.createProvider = (b) => {
    assert.equal(b.credentials.secret_key, "sk_test_nativeMerchant");
    const provider = factory(b),
      sdk = provider.stripe_;
    sdk.paymentIntents.create = async (body) => {
      const id = "pi_" + body.metadata.session_id.replace(/_/g, "");
      const p = {
        id,
        client_secret: id + "_secret_synthetic",
        amount: body.amount,
        amount_received: body.amount,
        currency: body.currency,
        metadata: body.metadata,
        status: "requires_capture",
        livemode: false,
      };
      intents.set(id, p);
      return { ...p };
    };
    sdk.paymentIntents.retrieve = async (id) => ({ ...intents.get(id) });
    sdk.paymentIntents.capture = async (id) => {
      const p = intents.get(id);
      p.status = "succeeded";
      return { ...p };
    };
    sdk.refunds.create = async (body, context) => {
      posts++;
      assert.ok(/^mrf_[a-f0-9]{64}$/.test(context.idempotencyKey));
      assert.equal(body.amount, 2200);
      assert.equal(
        remoteRefunds.has(body.payment_intent),
        false,
        "must never refund twice",
      );
      const refund = {
        id: "re_" + body.payment_intent.slice(3),
        amount: body.amount,
        currency: "usd",
        payment_intent: body.payment_intent,
        status: "succeeded",
      };
      remoteRefunds.set(body.payment_intent, refund);
      if (loseResponse) {
        failRead = true;
        throw Error("synthetic connection lost after provider committed");
      }
      return refund;
    };
    return provider;
  };
  globalThis.fetch = async (url, request) => {
    if (String(url).startsWith("https://api.stripe.com/v1/")) {
      reads++;
      assert.equal(request.method, undefined);
      assert.equal(
        request.headers.authorization,
        "Bearer sk_test_nativeMerchant",
      );
      if (failRead) throw Error("synthetic provider read outage");
      const path = String(url).slice("https://api.stripe.com/v1/".length);
      if (path.startsWith("payment_intents/"))
        return Response.json(
          intents.get(path.slice("payment_intents/".length)),
        );
      if (path.startsWith("refunds?")) {
        const id = new URL(String(url)).searchParams.get("payment_intent");
        return Response.json({
          has_more: false,
          data: remoteRefunds.has(id) ? [remoteRefunds.get(id)] : [],
        });
      }
      throw Error("unexpected synthetic Stripe path");
    }
    return oldFetch(url, request);
  };
  try {
    const channel = await container
      .resolve(Modules.SALES_CHANNEL)
      .createSalesChannels({ name: "Synthetic refund channel" });
    const location = await container
      .resolve(Modules.STOCK_LOCATION)
      .createStockLocations({ name: "Synthetic refund warehouse" });
    await db("sales_channel_stock_location").insert({
      id: "scsl_refundSynthetic",
      sales_channel_id: channel.id,
      stock_location_id: location.id,
    });
    const product = await container.resolve(Modules.PRODUCT).createProducts({
      title: "Synthetic refund item",
      handle: "synthetic-refund-item",
      status: "published",
      variants: [
        {
          title: "Tracked refund",
          manage_inventory: true,
          allow_backorder: false,
        },
      ],
    });
    const [variant] = await container
      .resolve(Modules.PRODUCT)
      .listProductVariants({ product_id: product.id });
    const inv = container.resolve(Modules.INVENTORY),
      item = await inv.createInventoryItems({
        sku: "synthetic-refund",
        requires_shipping: false,
      });
    await inv.createInventoryLevels({
      inventory_item_id: item.id,
      location_id: location.id,
      stocked_quantity: 20,
    });
    await db("product_variant_inventory_item").insert({
      id: "pvii_refundSynthetic",
      variant_id: variant.id,
      inventory_item_id: item.id,
      required_quantity: 1,
    });
    await db("product_sales_channel").insert({
      id: "psc_refundSynthetic",
      product_id: product.id,
      sales_channel_id: channel.id,
    });
    const [region] = await container
      .resolve(Modules.REGION)
      .listRegions({ currency_code: "usd" });
    async function paidOrder(
      shipped = false,
      allocated = false,
      rounded = false,
    ) {
      const cart = await cartService.createCarts({
        region_id: region.id,
        sales_channel_id: channel.id,
        currency_code: "usd",
        email: "synthetic-refund@example.test",
        shipping_address: {
          first_name: "Synthetic",
          last_name: "Refund",
          address_1: "Test only",
          country_code: "us",
        },
      });
      await cartService.addLineItems({
        cart_id: cart.id,
        title: product.title,
        variant_id: variant.id,
        product_id: product.id,
        quantity: 2,
        unit_price: allocated ? 10 : 11,
        is_tax_inclusive: false,
        requires_shipping: false,
      });
      if (allocated) {
        const [line] = await db("cart_line_item").where({ cart_id: cart.id });
        await cartService.setLineItemTaxLines(cart.id, [
          {
            item_id: line.id,
            code: "VAT20",
            rate: rounded ? 8.875 : 20,
            description: "Synthetic VAT",
          },
        ]);
        if (!rounded)
          await cartService.setLineItemAdjustments(cart.id, [
            {
              item_id: line.id,
              code: "NATIVE_RETURN_DISCOUNT",
              amount: 2,
              is_tax_inclusive: false,
            },
          ]);
        await cartService.addShippingMethods({
          cart_id: cart.id,
          name: "Original paid shipping",
          amount: rounded ? 0.2 : 0.4,
          is_tax_inclusive: false,
        });
        if (rounded)
          await cartService.setShippingMethodTaxLines(cart.id, [
            {
              shipping_method_id: (
                await db("cart_shipping_method")
                  .where({ cart_id: cart.id })
                  .first()
              ).id,
              code: "SHIPPING_TAX",
              rate: 12.5,
              description: "Synthetic shipping tax",
            },
          ]);
      }
      await createPaymentCollectionForCartWorkflow(container).run({
        input: { cart_id: cart.id },
      });
      const link = await db("cart_payment_collection")
        .where({ cart_id: cart.id })
        .first();
      await createPaymentSessionsWorkflow(container).run({
        input: {
          payment_collection_id: link.payment_collection_id,
          provider_id: "pp_stripe_stripe",
        },
      });
      const { result: order } = await completeCartWorkflow(container).run({
        input: { id: cart.id },
      });
      const p = await db("payment")
        .where({ payment_collection_id: link.payment_collection_id })
        .first();
      await capturePaymentWorkflow(container).run({
        input: { payment_id: p.id },
      });
      await require("./native-captured-email.cjs")({
        container,
        db,
        orderId: order.id,
      });
      const lines = await db("order_item").where({ order_id: order.id });
      const reservations = await db("reservation_item")
        .whereIn(
          "line_item_id",
          lines.map((l) => l.item_id),
        )
        .whereNull("deleted_at");
      assert.equal(reservations.length, 1);
      if (shipped === "selected") {
        await require("./native-conventional-shipping.cjs")({
          container,
          orderId: order.id,
        });
      } else if (shipped) {
        // Existing native shipped fixture. Refund must preserve this and must never restock it.
        const fulfillment = { id: "ful_" + order.id };
        await db("fulfillment").insert({
          id: fulfillment.id,
          location_id: location.id,
          requires_shipping: false,
        });
        await db("fulfillment_item").insert({
          id: "fulit_" + order.id,
          fulfillment_id: fulfillment.id,
          title: "Synthetic",
          sku: "synthetic-refund",
          barcode: "",
          quantity: 2,
          raw_quantity: { value: "2", precision: 20 },
          line_item_id: lines[0].item_id,
          inventory_item_id: item.id,
        });
        await db("fulfillment")
          .where({ id: fulfillment.id })
          .update({ shipped_at: new Date(), packed_at: new Date() });
        await db("order_fulfillment").insert({
          id: "ordful_" + order.id,
          order_id: order.id,
          fulfillment_id: fulfillment.id,
        });
        await db("order_item")
          .where({ order_id: order.id })
          .update({
            fulfilled_quantity: 2,
            raw_fulfilled_quantity: { value: "2", precision: 20 },
            shipped_quantity: 2,
            raw_shipped_quantity: { value: "2", precision: 20 },
          });
        await inv.deleteReservationItems(reservations.map((r) => r.id));
        await inv.adjustInventory(item.id, location.id, -2);
      }
      return { order, p, reservations };
    }
    const canceled = await paidOrder(),
      shipped = await paidOrder("selected"),
      unknown = await paidOrder();
    const partialRefundOrder = await paidOrder("selected");
    await require("./native-partial-refunds.cjs")({
      container,
      orderId: partialRefundOrder.order.id,
    });
    const allocatedRefundOrder = await paidOrder("selected", true);
    await require("./native-partial-refunds.cjs")({
      container,
      orderId: allocatedRefundOrder.order.id,
      allocated: true,
    });
    const roundedRefundOrder = await paidOrder("selected", true, true);
    await require("./native-partial-refunds.cjs")({
      container,
      orderId: roundedRefundOrder.order.id,
      allocated: true,
      rounded: true,
    });
    async function command(order, kind, key) {
      const row = (await readNativeRefundOrders(container)).orders.find(
        (o) => o.id === order.id,
      );
      assert.ok(row);
      return { kind, command_id: key.repeat(32), revision: row.revision };
    }
    await require("./native-refund-email.cjs")({
      container,
      db,
      orderId: canceled.order.id,
      expected: false,
    });
    const cancelCommand = await command(canceled.order, "cancel", "a");
    await assert.rejects(
      () =>
        admitOrderRefund(container, "user_synthetic", canceled.order.id, {
          ...cancelCommand,
          revision: "f".repeat(64),
        }),
      /Reload/,
    );
    const before = await db("inventory_level")
      .where({ inventory_item_id: item.id, location_id: location.id })
      .first();
    const canceledResult = await admitOrderRefund(
      container,
      "user_synthetic",
      canceled.order.id,
      cancelCommand,
    );
    assert.equal(
      canceledResult.state,
      "canceled",
      JSON.stringify(canceledResult),
    );
    await require("./native-refund-email.cjs")({
      container,
      db,
      orderId: canceled.order.id,
    });
    assert.equal(posts, 1);
    const after = await db("inventory_level").where({ id: before.id }).first();
    assert.equal(
      Number(after.stocked_quantity),
      Number(before.stocked_quantity),
    );
    assert.equal(
      Number(after.reserved_quantity),
      Number(before.reserved_quantity) - 2,
    );
    assert.ok(
      (
        await db("reservation_item")
          .where({ id: canceled.reservations[0].id })
          .first()
      ).deleted_at,
    );
    assert.equal(
      (
        await admitOrderRefund(
          container,
          "user_synthetic",
          canceled.order.id,
          cancelCommand,
        )
      ).replay,
      true,
    );
    assert.equal(posts, 1);
    await assert.rejects(
      () =>
        admitOrderRefund(container, "user_synthetic", canceled.order.id, {
          ...cancelCommand,
          command_id: "b".repeat(32),
        }),
      /already reserved/,
    );
    await require("./native-order-delivery.cjs")({
      container,
      orderId: shipped.order.id,
      install: false,
    });
    const refundCommand = await command(shipped.order, "refund", "b");
    const refund = await admitOrderRefund(
      container,
      "user_synthetic",
      shipped.order.id,
      refundCommand,
    );
    assert.equal(refund.state, "refunded");
    await require("./native-refund-email.cjs")({
      container,
      db,
      orderId: shipped.order.id,
    });
    assert.equal(posts, 2);
    const unchangedStock = await db("inventory_level")
      .where({ id: before.id })
      .first();
    assert.equal(
      Number(unchangedStock.stocked_quantity),
      Number(after.stocked_quantity),
    );
    // Unknown outcome: POST committed remotely, response lost. Duplicate actions never POST again.
    loseResponse = true;
    const unknownCommand = await command(unknown.order, "cancel", "c");
    const uncertain = await admitOrderRefund(
      container,
      "user_synthetic",
      unknown.order.id,
      unknownCommand,
    );
    assert.equal(uncertain.state, "refund_pending");
    await require("./native-refund-email.cjs")({
      container,
      db,
      orderId: unknown.order.id,
      expected: false,
    });
    assert.equal(uncertain.outcome, "unknown_do_not_resubmit");
    assert.equal(posts, 3);
    assert.equal(
      (await db("order").where({ id: unknown.order.id }).first()).status,
      "pending",
    );
    await admitOrderRefund(
      container,
      "user_synthetic",
      unknown.order.id,
      unknownCommand,
    );
    assert.equal(posts, 3);
    await reconcileOrderRefund(container, uncertain.id);
    assert.equal(posts, 3);
    // Disabling/changing current merchant selection cannot reroute an existing refund's account.
    const selection = lib("payment-connection/merchant-checkout");
    const current = await selection.readMerchantSelection(container);
    const moyasarDraft = await db("merchant_gateway_draft")
      .where({ gateway: "moyasar", environment: "test" })
      .first();
    await selection.changeMerchantSelection(container, "user_synthetic", {
      operation: "enable",
      gateway: "moyasar",
      revision: current.revision,
      draft_revision: moyasarDraft.revision,
    });
    const drafts = lib("payment-connection/gateway-drafts");
    const stripeDraft = await db("merchant_gateway_draft")
      .where({ gateway: "stripe", environment: "test" })
      .first();
    await drafts.writeMerchantGatewayDraft(
      container,
      "stripe",
      "user_synthetic",
      drafts.merchantGatewayCommand({
        operation: "save",
        environment: "test",
        revision: stripeDraft.revision,
        password: "synthetic",
        mfa_code: "",
        credentials: {
          secret_key: "sk_test_rotatedMerchant",
          publishable_key: "pk_test_rotatedMerchant",
          webhook_secret: "whsec_rotatedMerchant",
        },
      }),
    );
    failRead = false;
    loseResponse = false;
    // Crash after provider confirmation, before local accounting commits; recovery is local-only.
    await db.raw(
      `create function synthetic_refund_crash() returns trigger language plpgsql as $$ begin raise exception 'synthetic refund precommit crash';end $$;create constraint trigger synthetic_refund_crash after insert on merchant_order_refund_effect deferrable initially deferred for each row execute function synthetic_refund_crash()`,
    );
    await assert.rejects(
      () => reconcileOrderRefund(container, uncertain.id),
      /synthetic refund precommit crash/,
    );
    assert.equal(
      (await db("merchant_order_refund_effect").where({ id: uncertain.id }))
        .length,
      0,
    );
    await require("./native-refund-email.cjs")({
      container,
      db,
      orderId: unknown.order.id,
      expected: false,
    });
    assert.equal(posts, 3);
    await db.raw(
      "drop trigger synthetic_refund_crash on merchant_order_refund_effect;drop function synthetic_refund_crash()",
    );
    process.env.MERCHANT_ORDER_REFUND_RECONCILIATION_ENABLED = "true";
    await require(base + "/jobs/merchant-order-refunds-reconcile.js").default(
      container,
    );
    const recovered = await reconcileOrderRefund(container, uncertain.id);
    assert.equal(recovered.state, "canceled");
    await require("./native-refund-email.cjs")({
      container,
      db,
      orderId: unknown.order.id,
      mode: "lost-response",
    });
    assert.equal(posts, 3);
    for (const o of [canceled.order, shipped.order, unknown.order]) {
      assert.equal(
        (
          await db("order_transaction").where({
            order_id: o.id,
            reference: "refund",
          })
        ).length,
        1,
      );
      assert.equal(
        (await db("order_credit_line").where({ order_id: o.id })).length,
        1,
      );
      const summary = await db("order_summary")
        .where({ order_id: o.id })
        .first();
      assert.equal(Number(summary.totals.refunded_total), 22);
      assert.equal(Number(summary.totals.pending_difference), 0);
      assert.equal(Number(summary.totals.current_order_total), 0);
    }
    await assert.rejects(
      db("refund").where({ payment_id: canceled.p.id }).update({ amount: 1 }),
      /Native refund changed/,
    );
    await assert.rejects(
      db("merchant_order_refund_dispatch").delete(),
      /append-only/,
    );
    const middleware = lib("checkout-admin-write").checkoutAdminWriteMiddleware;
    let nextError;
    await middleware(
      {
        scope: container,
        originalUrl: "/admin/payments/" + canceled.p.id + "/refund",
        body: { amount: 22 },
      },
      { headersSent: false, destroyed: false },
      (error) => {
        nextError = error;
      },
    );
    assert.ok(
      nextError,
      "native refund endpoint must stop before invoking another provider",
    );
    assert.equal(posts, 3);

    // Provider-specific inspection contracts, using signed synthetic setup data, never monetary writes.
    const sessionConfig = lib(
      "payment-connection/merchant-checkout",
    ).merchantSessionConfiguration;
    const moyasar =
      payments.paymentProviderService_.retrieveProvider("pp_moyasar_moyasar");
    const mpin = await db("merchant_payment_session")
      .where({ gateway: "moyasar" })
      .first();
    const mbinding = await sessionConfig(container, "moyasar", mpin.session_id);
    const mdata = moyasar.output(mbinding, {
      data: { payment_id: "syntheticRefundMoyasar" },
    }).data;
    let refunded = 0;
    globalThis.fetch = async (url, request) => {
      assert.equal(
        url,
        "https://api.moyasar.com/v1/payments/syntheticRefundMoyasar",
      );
      assert.equal(request.method, "GET");
      return Response.json({
        id: "syntheticRefundMoyasar",
        amount: Number(mpin.amount_minor),
        currency: mpin.currency.toUpperCase(),
        status: "paid",
        refunded,
      });
    };
    assert.equal(
      (await moyasar.inspectOrderRefund({ data: mdata })).state,
      "none",
    );
    refunded = 100;
    assert.equal(
      (await moyasar.inspectOrderRefund({ data: mdata })).state,
      "review_required",
    );
    refunded = Number(mpin.amount_minor);
    assert.equal(
      (await moyasar.inspectOrderRefund({ data: mdata })).state,
      "succeeded",
    );
    const iyzico =
      payments.paymentProviderService_.retrieveProvider("pp_iyzico_iyzico");
    const ipin = await db("merchant_payment_session")
      .where({ gateway: "iyzico" })
      .first();
    const ibinding = await sessionConfig(container, "iyzico", ipin.session_id);
    const idata = iyzico.output(ibinding, {
      data: { synthetic: "inspection-only" },
    }).data;
    globalThis.fetch = async () => {
      throw Error("iyzico uncertain refund inspection must never POST");
    };
    assert.equal(
      (await iyzico.inspectOrderRefund({ data: idata })).state,
      "none",
    );
    const rid =
      "iyzrf_" +
      require("node:crypto")
        .createHash("sha256")
        .update(ipin.session_id)
        .digest("hex");
    const ledger = container.resolve("paymentLedger");
    await ledger.createIyzicoRefundAttempts({
      id: rid,
      session_id: ipin.session_id,
      payment_key: "a".repeat(64),
      request_hash: "b".repeat(64),
      state: "creating",
    });
    assert.equal(
      (await iyzico.inspectOrderRefund({ data: idata })).state,
      "review_required",
    );
    await ledger.updateIyzicoRefundAttempts({
      id: rid,
      state: "ready",
      receipt: {
        reference: rid,
        amount_minor: ipin.amount_minor,
        currency: ipin.currency.toUpperCase(),
      },
    });
    assert.equal(
      (await iyzico.inspectOrderRefund({ data: idata })).state,
      "succeeded",
    );
    const shippedLink = await db("order_fulfillment")
      .where({ order_id: shipped.order.id })
      .first();
    nextError = undefined;
    await middleware(
      {
        scope: container,
        originalUrl:
          "/admin/fulfillments/" + shippedLink.fulfillment_id + "/cancel",
        body: {},
      },
      { headersSent: false, destroyed: false },
      (error) => {
        nextError = error;
      },
    );
    assert.ok(
      nextError,
      "native shipment cancellation must not bypass a refund journal",
    );
    await assert.rejects(
      db("fulfillment")
        .where({ id: shippedLink.fulfillment_id })
        .update({ canceled_at: new Date() }),
      /Refund shipment changed|Delivery fulfillment changed/,
    );
    assert.ok(reads > 3);
    console.log(
      "Merchant refund native acceptance PASS: original signed Stripe account -> full cancel+reservation release / shipped full refund without restock -> unknown provider commit -> no resubmit -> read-only reconciliation -> precommit crash rollback -> one local refund transaction/credit; synthetic provider only",
    );
  } finally {
    adapter.createProvider = factory;
    globalThis.fetch = oldFetch;
  }
};
