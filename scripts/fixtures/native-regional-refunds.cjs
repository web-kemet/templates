// Real native merchant Moyasar/iyzico lifecycle. Synthetic HTTP transports only; no provider network.
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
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
  const { admitOrderRefund, reconcileOrderRefund, readNativeRefundOrders } =
    lib("order-operations/refund");
  const selection = lib("payment-connection/merchant-checkout"),
    drafts = lib("payment-connection/gateway-drafts");
  const payments = container.resolve(Modules.PAYMENT),
    carts = container.resolve(Modules.CART),
    inv = container.resolve(Modules.INVENTORY);
  await db.transaction((trx) =>
    lib(
      "order-operations/regional-partial-refund-install",
    ).installRegionalPartialRefundGuards(trx),
  );
  const oldFetch = globalThis.fetch,
    oldIp = process.env.PAYMENT_REFUND_REQUEST_IP;
  process.env.PAYMENT_REFUND_REQUEST_IP = "192.0.2.72";
  try {
    for (const gateway of ["moyasar", "iyzico"]) {
      const currency = gateway === "moyasar" ? "sar" : "try",
        country = gateway === "moyasar" ? "sa" : "tr";
      const versions = await db("merchant_gateway_draft")
        .where({ gateway, environment: "test" })
        .first();
      const current = await selection.readMerchantSelection(container);
      await selection.changeMerchantSelection(container, "user_synthetic", {
        operation: "enable",
        gateway,
        revision: current.revision,
        draft_revision: versions.revision,
      });
      const states = new Map(),
        forms = new Map(),
        refundPosts = new Map(),
        partialIds = new Set(),
        sequentialIds = new Set();
      let creates = 0,
        readCalls = 0,
        loseResponseFor = null,
        blockReads = false,
        mutations = 0;
      const secret = "synthetic_merchant_secret";
      const sign = (values) =>
        createHmac("sha256", secret).update(values.join(":")).digest("hex");
      const iyziAuth = (libPath) =>
        require(base + "/integrations/iyzico/client.js")[libPath];
      globalThis.fetch = async (url, request) => {
        if (
          new URL(url).hostname !== "api.moyasar.com" &&
          new URL(url).hostname !== "sandbox-api.iyzipay.com"
        )
          return oldFetch(url, request);
        const parsed = new URL(url);
        const method = request.method || "GET";
        if (gateway === "moyasar") {
          assert.equal(parsed.origin, "https://api.moyasar.com");
          assert.equal(
            request.headers.Authorization,
            "Basic " +
              Buffer.from("sk_test_nativeMerchant:").toString("base64"),
          );
          const body = request.body ? JSON.parse(request.body) : {};
          if (method === "POST" && parsed.pathname === "/v1/payment_intents") {
            creates++;
            assert.equal(body.amount, 2200);
            assert.equal(body.currency, "SAR");
            return Response.json({
              id: "intent_regional" + creates,
              client_secret: "synthetic_intent_secret" + creates,
              status: "created",
              amount: 2200,
              currency: "SAR",
              expires_at: new Date(Date.now() + 3600000).toISOString(),
            });
          }
          const match = parsed.pathname.match(
            /^\/v1\/payments\/([A-Za-z0-9_-]+)(?:\/(capture|refund))?$/,
          );
          assert.ok(match, parsed.pathname);
          const state = states.get(match[1]);
          assert.ok(state, "original payment identity");
          if (method === "GET") {
            readCalls++;
            if (blockReads) throw Error("synthetic read outage");
            return Response.json(state);
          }
          assert.equal(method, "POST");
          mutations++;
          if (match[2] === "capture") {
            state.status = "captured";
            state.captured = 2200;
            return Response.json(state);
          }
          assert.equal(match[2], "refund");
          assert.equal(body.amount, partialIds.has(state.id) ? 1100 : 2200);
          assert.equal(
            state.refunded,
            sequentialIds.has(state.id) ? 1100 : 0,
            "new command requires exact accounted previous aggregate",
          );
          refundPosts.set(state.id, (refundPosts.get(state.id) || 0) + 1);
          state.refunded += body.amount;
          state.status = "refunded";
          if (loseResponseFor === state.id)
            throw Error("synthetic response lost after refund committed");
          return Response.json(state);
        }
        assert.equal(parsed.origin, "https://sandbox-api.iyzipay.com");
        assert.equal(method, "POST");
        assert.equal(
          request.headers.Authorization,
          iyziAuth("iyzicoAuthorization")(
            "synthetic_merchant_api",
            secret,
            parsed.pathname,
            request.body,
            request.headers["x-iyzi-rnd"],
          ),
        );
        const body = JSON.parse(request.body);
        if (
          parsed.pathname ===
          "/payment/iyzipos/checkoutform/initialize/auth/ecom"
        ) {
          creates++;
          const token = "token_regional" + creates;
          forms.set(token, {
            payment_id: "payment_regional" + creates,
            token,
            reference: body.conversationId,
            basket_id: body.basketId,
            amount: body.price,
            currency: body.currency,
          });
          return Response.json({
            status: "success",
            conversationId: body.conversationId,
            token,
            paymentPageUrl: "https://sandbox-cpp.iyzipay.com/?token=" + token,
            signature: sign([body.conversationId, token]),
          });
        }
        if (
          parsed.pathname === "/payment/iyzipos/checkoutform/auth/ecom/detail"
        ) {
          readCalls++;
          const state = forms.get(body.token);
          assert.ok(state);
          const response = {
            status: "success",
            conversationId: body.conversationId,
            basketId: state.basket_id,
            token: state.token,
            currency: state.currency,
            price: state.amount,
            paidPrice: state.amount,
            paymentId: state.payment_id,
            paymentStatus: "SUCCESS",
            fraudStatus: 1,
          };
          response.signature = sign([
            response.paymentStatus,
            response.paymentId,
            response.currency,
            response.basketId,
            response.conversationId,
            response.paidPrice,
            response.price,
            response.token,
          ]);
          return Response.json(response);
        }
        assert.equal(parsed.pathname, "/v2/payment/refund");
        assert.equal(
          body.price,
          partialIds.has(body.paymentId) ? "11.00" : "22.00",
        );
        assert.equal(body.ip, "192.0.2.72");
        mutations++;
        assert.equal(
          refundPosts.get(body.paymentId) || 0,
          0,
          "iyzico must never submit an unknown refund twice",
        );
        refundPosts.set(body.paymentId, 1);
        if (loseResponseFor === body.paymentId)
          throw Error(
            "synthetic iyzico refund committed, acknowledgement lost",
          );
        return Response.json({
          status: "success",
          conversationId: body.conversationId,
          paymentId: body.paymentId,
          currency: body.currency,
          price: body.price,
          signature: sign([body.paymentId, body.conversationId]),
        });
      };
      const channel = await container
        .resolve(Modules.SALES_CHANNEL)
        .createSalesChannels({ name: "Synthetic regional " + gateway });
      const location = await container
        .resolve(Modules.STOCK_LOCATION)
        .createStockLocations({ name: "Synthetic regional " + gateway });
      await db("sales_channel_stock_location").insert({
        id: "scsl_regional_" + gateway,
        sales_channel_id: channel.id,
        stock_location_id: location.id,
      });
      const product = await container.resolve(Modules.PRODUCT).createProducts({
        title: "Synthetic " + gateway,
        handle: "regional-refund-" + gateway,
        status: "published",
        variants: [
          {
            title: "Tracked",
            manage_inventory: true,
            allow_backorder: false,
          },
        ],
      });
      const [variant] = await container
        .resolve(Modules.PRODUCT)
        .listProductVariants({ product_id: product.id });
      const item = await inv.createInventoryItems({
        sku: "regional-refund-" + gateway,
        requires_shipping: false,
      });
      await inv.createInventoryLevels({
        inventory_item_id: item.id,
        location_id: location.id,
        stocked_quantity: 30,
      });
      await db("product_variant_inventory_item").insert({
        id: "pvii_regional_" + gateway,
        variant_id: variant.id,
        inventory_item_id: item.id,
        required_quantity: 1,
      });
      await db("product_sales_channel").insert({
        id: "psc_regional_" + gateway,
        product_id: product.id,
        sales_channel_id: channel.id,
      });
      const [region] = await container
        .resolve(Modules.REGION)
        .listRegions({ currency_code: currency });
      assert.ok(region);
      const customer = await container
        .resolve(Modules.CUSTOMER)
        .createCustomers({
          email: `${gateway}-regional-customer@example.test`,
          has_account: true,
        });
      // The pinned merchant wrapper is resolved by the actual native payment module, not a fake provider.
      async function paid(shipped = false, vat = false) {
        const cart = await carts.createCarts({
          region_id: region.id,
          sales_channel_id: channel.id,
          currency_code: currency,
          email: "regional-refund@example.test",
          customer_id: customer.id,
          shipping_address: {
            first_name: "Synthetic",
            last_name: "Buyer",
            address_1: "Test only",
            country_code: country,
            city: "Synthetic city",
            postal_code: "34000",
          },
        });
        await carts.addLineItems({
          cart_id: cart.id,
          title: product.title,
          variant_id: variant.id,
          product_id: product.id,
          quantity: 2,
          unit_price: 11,
          is_tax_inclusive: vat,
          requires_shipping: false,
        });
        if (vat) {
          const row = await carts.retrieveCart(cart.id, {
            relations: ["items"],
          });
          await carts.setLineItemTaxLines(cart.id, [
            {
              item_id: row.items[0].id,
              rate: 15,
              code: "SYNTHETIC-SA-15",
              name: "Saudi VAT",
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
            provider_id: "pp_" + gateway + "_" + gateway,
          },
        });
        let session = await db("payment_session")
          .where({ payment_collection_id: link.payment_collection_id })
          .first();
        let remoteId;
        if (gateway === "moyasar") {
          remoteId = session.data.payment_id;
          states.set(remoteId, {
            id: remoteId,
            status: "authorized",
            amount: 2200,
            currency: "SAR",
            refunded: 0,
            captured: 0,
            metadata: { medusa_session_id: session.id },
            source: { type: "creditcard" },
          });
        } else {
          const config = await selection.merchantSessionConfiguration(
            container,
            gateway,
            session.id,
          );
          const { data: graph } = await container
            .resolve(ContainerRegistrationKeys.QUERY)
            .graph({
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
          const projection = lib(
            "native-iyzico-projection",
          ).nativeIyzicoProjection(
            graph[0],
            session,
            {
              identityNumber: "11111111111",
              trustedIp: "192.0.2.73",
              billingSameAsShipping: true,
            },
            config.bindingSecret,
          );
          await payments.updatePaymentSession({
            id: session.id,
            amount: 22,
            currency_code: currency,
            data: { ...session.data, ...projection },
          });
          session = await db("payment_session")
            .where({ id: session.id })
            .first();
          remoteId = forms.get(session.data.token).payment_id;
        }
        const { result: order } = await completeCartWorkflow(container).run({
          input: { id: cart.id },
        });
        const p = await db("payment")
          .where({ payment_collection_id: link.payment_collection_id })
          .first();
        await capturePaymentWorkflow(container).run({
          input: { payment_id: p.id },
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
          const fulfillmentId = "ful_" + order.id;
          await db("fulfillment").insert({
            id: fulfillmentId,
            location_id: location.id,
            requires_shipping: false,
            packed_at: new Date(),
            shipped_at: new Date(),
          });
          await db("fulfillment_item").insert({
            id: "fulit_" + order.id,
            fulfillment_id: fulfillmentId,
            title: "Synthetic",
            sku: "regional-refund-" + gateway,
            barcode: "",
            quantity: 2,
            raw_quantity: { value: "2", precision: 20 },
            line_item_id: lines[0].item_id,
            inventory_item_id: item.id,
          });
          await db("order_fulfillment").insert({
            id: "ordful_" + order.id,
            order_id: order.id,
            fulfillment_id: fulfillmentId,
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
        await require("./native-captured-email.cjs")({
          container,
          db,
          orderId: order.id,
        });
        return {
          order,
          p,
          remoteId,
          reservations,
          session,
          customer_id: customer.id,
        };
      }
      const vatSource = gateway === "moyasar" ? await paid(false, true) : null;
      if (vatSource) {
        process.env.PAYMENT_REFUND_REQUEST_IP = "192.0.2.73";
        const result = await admitOrderRefund(
          container,
          "user_synthetic",
          vatSource.order.id,
          await command(vatSource, "cancel", "f"),
        );
        assert.equal(result.state, "canceled", JSON.stringify(result));
        process.env.PAYMENT_REFUND_REQUEST_IP = "192.0.2.72";
      }
      const canceled = await paid(),
        shipped = await paid("selected"),
        uncertain = await paid(),
        receiptRecovery = gateway === "iyzico" ? await paid() : null;
      const partialSuccess = await paid("selected"),
        partialUnknown = await paid("selected"),
        partialConfirmed = await paid("selected");
      const browserOrder =
        gateway === "moyasar" && process.env.CHECKOUT_SHARED_BROWSER_ROOT
          ? await paid("selected")
          : null;
      if (browserOrder) partialIds.add(browserOrder.remoteId);
      for (const v of [partialSuccess, partialUnknown, partialConfirmed])
        partialIds.add(v.remoteId);
      const stockBefore = await db("inventory_level")
        .where({ inventory_item_id: item.id, location_id: location.id })
        .first();
      async function command(value, kind, char) {
        const view = (await readNativeRefundOrders(container)).orders.find(
          (o) => o.id === value.order.id,
        );
        assert.ok(view);
        return { kind, command_id: char.repeat(32), revision: view.revision };
      }
      const nativeAdapter = payments.paymentProviderService_.retrieveProvider(
        "pp_" + gateway + "_" + gateway,
      );
      const nativePayment = await db("payment")
        .where({ id: canceled.p.id })
        .first();
      assert.equal(
        (await nativeAdapter.inspectOrderRefund({ data: nativePayment.data }))
          .state,
        "none",
      );
      const statusProof = await nativeAdapter.getPaymentStatus({
        data: nativePayment.data,
      });
      assert.equal(statusProof.data.merchant_session_id, canceled.session.id);
      assert.equal(
        (await nativeAdapter.inspectOrderRefund({ data: statusProof.data }))
          .state,
        "none",
      );
      assert.equal(
        Object.prototype.hasOwnProperty.call(
          nativePayment.data,
          "iyzico_checkout",
        ),
        false,
      );
      assert.equal(
        Object.prototype.hasOwnProperty.call(
          nativePayment.data,
          "iyzico_projection_signature",
        ),
        false,
      );
      await assert.rejects(
        () =>
          nativeAdapter.inspectOrderRefund({
            data: { ...nativePayment.data, status: "tampered" },
          }),
        /proof mismatch/,
      );

      const customerOrders = require(base + "/lib/customer-orders.js");
      async function checkCustomerRefund(value, status) {
        const detail = await customerOrders.readCustomerOrder(
          container,
          value.customer_id,
          value.order.id,
        );
        assert.equal(detail.refunds.length, 1);
        assert.equal(detail.refunds[0].status, status);
        assert.equal(Number(detail.refunds[0].amount), 22);
        assert.equal(detail.return_requests_enabled, false);
      }
      const cancelCommand = await command(canceled, "cancel", "1");
      const cancel = await admitOrderRefund(
        container,
        "user_synthetic",
        canceled.order.id,
        cancelCommand,
      );
      assert.equal(
        cancel.state,
        "canceled",
        JSON.stringify({ cancel, mutations, posts: Array.from(refundPosts) }),
      );
      await require("./native-refund-email.cjs")({
        container,
        db,
        orderId: canceled.order.id,
      });
      const canceledStock = await db("inventory_level")
        .where({ id: stockBefore.id })
        .first();
      assert.equal(
        Number(canceledStock.stocked_quantity),
        Number(stockBefore.stocked_quantity),
      );
      assert.equal(
        Number(canceledStock.reserved_quantity),
        Number(stockBefore.reserved_quantity) - 2,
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
      assert.equal(refundPosts.get(canceled.remoteId), 1);
      const refund = await admitOrderRefund(
        container,
        "user_synthetic",
        shipped.order.id,
        await command(shipped, "refund", "2"),
      );
      assert.equal(refund.state, "refunded", JSON.stringify(refund));
      await checkCustomerRefund(shipped, "recorded");
      await checkCustomerRefund(canceled, "recorded");
      await require("./native-refund-email.cjs")({
        container,
        db,
        orderId: shipped.order.id,
      });
      const refundedStock = await db("inventory_level")
        .where({ id: stockBefore.id })
        .first();
      assert.equal(
        Number(refundedStock.stocked_quantity),
        Number(canceledStock.stocked_quantity),
      );
      assert.equal(
        Number(refundedStock.reserved_quantity),
        Number(canceledStock.reserved_quantity),
      );
      // The first refund reached the provider. All future actions for this command must be read-only.
      loseResponseFor = uncertain.remoteId;
      const unknownCommand = await command(uncertain, "cancel", "3");
      const unknown = await admitOrderRefund(
        container,
        "user_synthetic",
        uncertain.order.id,
        unknownCommand,
      );
      assert.equal(unknown.state, "refund_pending");
      await checkCustomerRefund(uncertain, "review_required");
      await require("./native-refund-email.cjs")({
        container,
        db,
        orderId: uncertain.order.id,
        expected: false,
      });
      assert.equal(unknown.outcome, "unknown_do_not_resubmit");
      assert.equal(refundPosts.get(uncertain.remoteId), 1);
      await admitOrderRefund(
        container,
        "user_synthetic",
        uncertain.order.id,
        unknownCommand,
      );
      assert.equal(refundPosts.get(uncertain.remoteId), 1);
      if (gateway === "moyasar") {
        blockReads = true;
        const outage = await reconcileOrderRefund(container, unknown.id);
        assert.equal(outage.state, "refund_pending");
        assert.equal(
          (await db("merchant_order_refund_effect").where({ id: unknown.id }))
            .length,
          0,
        );
        assert.equal(refundPosts.get(uncertain.remoteId), 1);
        blockReads = false;
      }

      if (receiptRecovery) {
        loseResponseFor = null;
        // Verified iyzico receipt persists, but acknowledgement in the outer journal fails.
        await db.raw(
          `create function synthetic_iyzico_confirmation_crash() returns trigger language plpgsql as $$ begin raise exception 'synthetic receipt acknowledgement crash';end $$;create trigger synthetic_iyzico_confirmation_crash before insert on merchant_order_refund_confirmation for each row execute function synthetic_iyzico_confirmation_crash()`,
        );
        const recover = await admitOrderRefund(
          container,
          "user_synthetic",
          receiptRecovery.order.id,
          await command(receiptRecovery, "cancel", "4"),
        );
        assert.equal(recover.state, "refund_pending");
        assert.equal(refundPosts.get(receiptRecovery.remoteId), 1);
        await db.raw(
          "drop trigger synthetic_iyzico_confirmation_crash on merchant_order_refund_confirmation;drop function synthetic_iyzico_confirmation_crash()",
        );
        const postsBefore = mutations;
        assert.equal(
          (await reconcileOrderRefund(container, recover.id)).state,
          "canceled",
        );
        await require("./native-refund-email.cjs")({
          container,
          db,
          orderId: receiptRecovery.order.id,
          mode: "lost-ack",
        });
        assert.equal(mutations, postsBefore);
      }
      // New gateway selection disabled and current credentials rotated: recovery still uses pinned originals.
      const active = await selection.readMerchantSelection(container);
      await selection.changeMerchantSelection(container, "user_synthetic", {
        operation: "disable",
        revision: active.revision,
      });
      const draft = await db("merchant_gateway_draft")
        .where({ gateway, environment: "test" })
        .first();
      await drafts.writeMerchantGatewayDraft(
        container,
        gateway,
        "user_synthetic",
        drafts.merchantGatewayCommand({
          operation: "save",
          environment: "test",
          revision: draft.revision,
          password: "synthetic",
          mfa_code: "",
          credentials:
            gateway === "moyasar"
              ? {
                  secret_key: "sk_test_regionalRotated",
                  publishable_key: "pk_test_regionalRotated",
                  webhook_secret: "syntheticRegionalRotatedWebhook",
                }
              : {
                  api_key: "synthetic_regional_rotated_api",
                  secret_key: "synthetic_regional_rotated_secret",
                },
        }),
      );
      process.env.PAYMENT_REFUND_REQUEST_IP = "192.0.2.99";
      const postsBefore = mutations;
      const reconciliation = await reconcileOrderRefund(container, unknown.id);
      await checkCustomerRefund(
        uncertain,
        gateway === "moyasar" ? "recorded" : "review_required",
      );
      if (gateway === "moyasar") assert.equal(reconciliation.state, "canceled");
      else {
        assert.equal(reconciliation.state, "review_required");
        assert.equal(
          (await db("merchant_order_refund_effect").where({ id: unknown.id }))
            .length,
          0,
        );
        assert.equal(
          (await db("order").where({ id: uncertain.order.id }).first()).status,
          "pending",
        );
        assert.equal(
          (
            await db("reservation_item")
              .where({ id: uncertain.reservations[0].id })
              .first()
          ).deleted_at,
          null,
        );
      }
      await require("./native-refund-email.cjs")({
        container,
        db,
        orderId: uncertain.order.id,
        expected: gateway === "moyasar",
        mode: "lost-ack",
      });
      await reconcileOrderRefund(container, unknown.id);
      assert.equal(mutations, postsBefore);
      assert.equal(refundPosts.get(uncertain.remoteId), 1);
      for (const value of [
        canceled,
        shipped,
        ...(gateway === "moyasar" ? [uncertain] : [receiptRecovery]),
      ]) {
        assert.equal(
          (await db("refund").where({ payment_id: value.p.id })).length,
          1,
        );
        assert.equal(
          (
            await db("order_transaction").where({
              order_id: value.order.id,
              reference: "refund",
            })
          ).length,
          1,
        );
        const summary = await db("order_summary")
          .where({ order_id: value.order.id })
          .first();
        assert.equal(Number(summary.totals.refunded_total), 22);
        assert.equal(Number(summary.totals.pending_difference), 0);
      }
      await require("./native-regional-partial-refunds.cjs")({
        container,
        gateway,
        orders: [partialSuccess, partialUnknown, partialConfirmed],
        setLost: (id) => {
          loseResponseFor = id;
        },
        posts: (id) => refundPosts.get(id) || 0,
        enableSequence: (id) => sequentialIds.add(id),
      });
      if (browserOrder)
        await require(
          process.env.CHECKOUT_SHARED_BROWSER_ROOT +
            "/scripts/fixtures/native-shared-browser.cjs",
        )({
          container,
          value: browserOrder,
          channelId: channel.id,
          root: process.env.CHECKOUT_SHARED_BROWSER_ROOT,
        });
      if (browserOrder)
        assert.equal(
          refundPosts.get(browserOrder.remoteId),
          1,
          "browser refund POST exactly once",
        );
      if (gateway === "moyasar") {
        const fiscal = lib("fiscal/native-order-documents");
        const config = {
          SAUDI_ORDER_DOCUMENTS_ENABLED: "true",
          PAYMENT_INSTALLATION_ID: process.env.PAYMENT_INSTALLATION_ID,
          SAUDI_ORDER_DOCUMENTS_ENVIRONMENT: "test",
          SAUDI_ORDER_DOCUMENTS_START_AT: "2020-01-01T00:00:00.000Z",
        };
        const events = await db("saudi_native_fiscal_event").where({
          installation_id: config.PAYMENT_INSTALLATION_ID,
        });
        assert.ok(
          events.some((e) => e.kind === "invoice"),
          "committed native captures create fiscal intake",
        );
        assert.ok(
          events.some((e) => e.kind === "credit_note"),
          "accounted native refunds create credit intake",
        );
        for (let n = 0; n < 100; n++) {
          const result = await fiscal.connectNextSaudiOrderDocument(
            container,
            config,
          );
          if (result.state === "idle") break;
          assert.ok(n < 99);
        }
        const view = await fiscal.readSaudiOrderDocuments(container, config);
        assert.equal(view.production_issuance_available, false);
        assert.ok(view.documents.length > 0);
        const connected = view.documents.filter(
          (d) => d.order_id === vatSource.order.id,
        );
        assert.equal(connected.length, 2, JSON.stringify(view));
        assert.ok(
          connected.every((d) => d.state === "test_source_connected"),
          JSON.stringify(connected),
        );
        const invoice = connected.find((d) => d.kind === "invoice"),
          credit = connected.find((d) => d.kind === "credit_note");
        assert.equal(credit.original_id, invoice.id);
        assert.equal(invoice.gross_minor, "2200");
        assert.equal(credit.gross_minor, invoice.gross_minor);
        assert.equal(credit.tax_minor, invoice.tax_minor);
        assert.equal(credit.net_minor, invoice.net_minor);
        assert.ok(
          view.documents
            .filter((d) => d.order_id !== vatSource.order.id)
            .every((d) => d.state === "review_required"),
          "zero-tax fixture is not silently promoted to a Saudi VAT invoice",
        );
        assert.equal(
          (await fiscal.connectNextSaudiOrderDocument(container, config)).state,
          "idle",
        );
        await assert.rejects(
          db("saudi_native_fiscal_event")
            .where({ id: events[0].id })
            .update({ source: { schema: 999 } }),
          /immutable/,
        );
        await assert.rejects(
          db("saudi_native_fiscal_event").insert({
            id: "fake",
            order_id: events[0].order_id,
            kind: "invoice",
            reference_id: "fake",
            source: {},
          }),
          /Native accounting/,
        );
        const { Migration20261230010100 } = require(
          base +
            "/modules/payment-ledger/migrations/Migration20261230010100.js",
        );
        const migration = new Migration20261230010100();
        await migration.down();
        await assert.rejects(
          db.transaction(async (trx) => {
            for (const q of migration.getQueries()) await trx.raw(q);
          }),
          /history prevents downgrade/,
        );
        console.log(
          "Saudi fiscal native capture/refund intake, explicit review, idempotence, immutable history and downgrade guard PASS",
        );
      }
      assert.ok(readCalls > 0);
      assert.ok(creates >= 3);
      console.log(
        gateway +
          " merchant refund native acceptance PASS: signed merchant checkout -> native capture -> full cancellation/inventory release + shipped refund/no restock -> one POST on lost response -> pinned recovery after disable/rotation; " +
          (gateway === "iyzico"
            ? "unknown receipt remains review, verified receipt recovers accounting"
            : "GET-only recovery completes accounting") +
          "; synthetic HTTP only",
      );
      process.env.PAYMENT_REFUND_REQUEST_IP = "192.0.2.72";
    }
  } finally {
    globalThis.fetch = oldFetch;
    if (oldIp === undefined) delete process.env.PAYMENT_REFUND_REQUEST_IP;
    else process.env.PAYMENT_REFUND_REQUEST_IP = oldIp;
  }
};
