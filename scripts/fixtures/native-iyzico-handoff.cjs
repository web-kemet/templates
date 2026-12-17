// Isolated native + HTTP acceptance. All iyzico API traffic is synthetic.
const assert = require("node:assert/strict");
const { createServer } = require("node:http");
const { createHmac, randomBytes } = require("node:crypto");
const { dirname, resolve } = require("node:path");
const { Modules } = require("@medusajs/framework/utils");
const { createRegionsWorkflow } = require("@medusajs/medusa/core-flows");
module.exports = async function ({ container, db }) {
  assert.equal(process.env.CHECKOUT_NATIVE_PROBE_DIR, process.cwd());
  const dir = dirname(process.env.CHECKOUT_ORDER_QUOTE_MODULE),
    lib = resolve(dir, "..");
  const { installCheckoutOwnerGuards } = require(
    resolve(dir, "checkout-owner.js"),
  );
  await db.transaction((trx) => installCheckoutOwnerGuards(trx));
  const { nativeIyzicoHttp } = require(resolve(lib, "native-iyzico-http.js"));
  const { checkoutHash } = require(resolve(lib, "checkout-coordination.js"));
  const { checkoutDisplayedPriceRevision } = require(
    resolve(lib, "checkout-pricing.js"),
  );
  const { checkoutWriteMiddleware } = require(
    resolve(lib, "checkout-write-middleware.js"),
  );
  const env = {
    IYZICO_NATIVE_TEST_CHECKOUT_ENABLED: "true",
    IYZICO_API_KEY: "synthetic_test_iyzico_api",
    IYZICO_SECRET_KEY: "synthetic_test_iyzico_secret",
    IYZICO_BINDING_SECRET: "synthetic-independent-iyzico-binding-secret",
    IYZICO_CHECKOUT_BRIDGE_SECRET: "synthetic-independent-iyzico-bridge-secret",
    IYZICO_CALLBACK_URL: "https://store.example.test/api/iyzico-return",
  };
  const prior = Object.fromEntries(
    Object.keys(env).map((k) => [k, process.env[k]]),
  );
  Object.assign(process.env, env);
  const oldFetch = globalThis.fetch,
    provider = container
      .resolve(Modules.PAYMENT)
      .paymentProviderService_.retrieveProvider("pp_iyzico_iyzico"),
    oldClient = provider.client_;
  const { IyzicoClient } = require(
    resolve(lib, "../integrations/iyzico/client.js"),
  );
  let server,
    creates = 0,
    reads = 0,
    settled = false,
    uncertainNextCreate = false,
    expectedSession,
    expectedCart;
  const sign = (values) =>
    createHmac("sha256", env.IYZICO_SECRET_KEY)
      .update(values.join(":"))
      .digest("hex");
  globalThis.fetch = async (url, request) => {
    if (!String(url).startsWith("https://sandbox-api.iyzipay.com/"))
      return oldFetch(url, request);
    const body = JSON.parse(request.body),
      path = new URL(url).pathname;
    let result;
    if (path === "/payment/iyzipos/checkoutform/initialize/auth/ecom") {
      creates++;
      if (uncertainNextCreate)
        throw Error(
          "Synthetic timeout after form creation may have reached iyzico",
        );
      assert.equal(body.price, "22.00");
      assert.equal(body.callbackUrl, env.IYZICO_CALLBACK_URL);
      assert.equal(body.basketId, expectedCart);
      expectedSession = body.conversationId;
      result = {
        status: "success",
        conversationId: expectedSession,
        token: "synthetic_handoff_token",
        paymentPageUrl:
          "https://sandbox-cpp.iyzipay.com/?token=synthetic_handoff_token",
        signature: sign([expectedSession, "synthetic_handoff_token"]),
      };
    } else if (path === "/payment/iyzipos/checkoutform/auth/ecom/detail") {
      reads++;
      assert.equal(body.conversationId, expectedSession);
      assert.equal(body.token, "synthetic_handoff_token");
      result = {
        status: "success",
        paymentStatus: "SUCCESS",
        paymentId: "98765",
        currency: "TRY",
        basketId: expectedCart,
        conversationId: expectedSession,
        paidPrice: 22,
        price: 22,
        token: "synthetic_handoff_token",
        fraudStatus: settled ? 1 : 0,
      };
      result.signature = sign([
        result.paymentStatus,
        result.paymentId,
        result.currency,
        result.basketId,
        result.conversationId,
        result.paidPrice,
        result.price,
        result.token,
      ]);
    } else throw Error("Unexpected synthetic iyzico API route");
    return new Response(JSON.stringify(result), { status: 200 });
  };
  provider.client_ = new IyzicoClient({
    apiKey: env.IYZICO_API_KEY,
    secretKey: env.IYZICO_SECRET_KEY,
    environment: "test",
    callbackUrl: env.IYZICO_CALLBACK_URL,
    fetch: globalThis.fetch,
  });
  try {
    const cartService = container.resolve(Modules.CART),
      fulfillment = container.resolve(Modules.FULFILLMENT);
    const regions = await container
      .resolve(Modules.REGION)
      .listRegions({ currency_code: "try" });
    assert.equal(regions.length, 1);
    const channel = await container
      .resolve(Modules.SALES_CHANNEL)
      .createSalesChannels({ name: "Synthetic handoff channel" });
    const profile = await fulfillment.createShippingProfiles({
      name: "Synthetic handoff shipping",
      type: "default",
    });
    const set = await fulfillment.createFulfillmentSets({
      name: "Synthetic handoff set",
      type: "shipping",
      service_zones: [
        {
          name: "Synthetic handoff zone",
          geo_zones: [{ type: "country", country_code: "tr" }],
        },
      ],
    });
    const option = await fulfillment.createShippingOptions({
      name: "Synthetic zero-cost delivery",
      price_type: "flat",
      provider_id: "manual_manual",
      service_zone_id: set.service_zones[0].id,
      shipping_profile_id: profile.id,
      type: {
        label: "Synthetic",
        description: "Scratch only",
        code: "synthetic-handoff",
      },
    });
    const product = await container.resolve(Modules.PRODUCT).createProducts({
      title: "Synthetic hosted checkout item",
      handle: "native-iyzico-handoff",
      status: "published",
      variants: [{ title: "Synthetic", manage_inventory: false }],
    });
    const [variant] = await container
      .resolve(Modules.PRODUCT)
      .listProductVariants({ product_id: product.id });
    await db("product_sales_channel").insert({
      id: "psc_iyzicoHandoff",
      product_id: product.id,
      sales_channel_id: channel.id,
    });
    await db("product_shipping_profile").insert({
      id: "psp_iyzicoHandoff",
      product_id: product.id,
      shipping_profile_id: profile.id,
    });
    const cart = await cartService.createCarts({
      region_id: regions[0].id,
      sales_channel_id: channel.id,
      currency_code: "try",
      email: "synthetic-handoff@example.test",
      shipping_address: {
        first_name: "Synthetic",
        last_name: "Buyer",
        address_1: "Test only",
        city: "Istanbul",
        country_code: "tr",
        postal_code: "34000",
      },
    });
    expectedCart = cart.id;
    const capability = randomBytes(32).toString("hex");
    server = createServer(async (req, res) => {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = JSON.parse(Buffer.concat(chunks).toString() || "{}");
      const response = Object.assign(res, {
        status(code) {
          res.statusCode = code;
          return this;
        },
        json(value) {
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify(value));
          return this;
        },
      });
      try {
        const request = {
          headers: req.headers,
          body,
          scope: container,
          originalUrl: req.url,
          auth_context: {},
        };
        if (req.url === "/mutate") {
          request.originalUrl = `/store/carts/${cart.id}`;
          await checkoutWriteMiddleware(request, response, async (error) => {
            if (error) {
              response.status(409).json({ status: "blocked" });
              return;
            }
            response.json({ status: "unexpectedly_admitted" });
          });
          return;
        }
        await nativeIyzicoHttp(request, response, req.url.slice(1));
      } catch {
        if (!res.writableEnded) {
          res.statusCode = 500;
          res.end("{}");
        }
      }
    });
    await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
    const base = `http://127.0.0.1:${server.address().port}`;
    async function post(
      path,
      body,
      owner = capability,
      bridge = env.IYZICO_CHECKOUT_BRIDGE_SECRET,
    ) {
      const response = await oldFetch(base + path, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-checkout-owner": owner,
          "x-checkout-bridge": bridge,
        },
        body: JSON.stringify(body),
      });
      assert.equal(
        Boolean(response.headers.get("cache-control")?.includes("no-store")),
        path !== "/mutate",
      );
      return { code: response.status, ...(await response.json()) };
    }
    assert.equal((await post("/bind", { cart_id: cart.id })).status, "bound");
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
    await cartService.addShippingMethods({
      cart_id: cart.id,
      name: option.name,
      shipping_option_id: option.id,
      amount: 0,
      is_tax_inclusive: false,
    });
    const read = async (target = cart.id) => {
      const { data } = await container.resolve("query").graph({
        entity: "cart",
        filters: { id: target },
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
      });
      return JSON.parse(JSON.stringify(data[0]));
    };
    let snapshot = await read();
    const revision = checkoutHash({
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
    snapshot = await read();
    const input = {
      cart_id: cart.id,
      delivery_revision: revision,
      price_revision: checkoutDisplayedPriceRevision(snapshot),
      identity_number: "11111111111",
      trusted_ip: "192.0.2.1",
      billing_same_as_shipping: true,
    };
    assert.equal((await post("/handoff", input, "0".repeat(64))).code, 403);
    assert.equal(
      (await post("/handoff", input, capability, "wrong")).code,
      403,
    );
    assert.equal(creates, 0);
    assert.equal(
      (await post("/handoff", { ...input, price_revision: "0".repeat(64) }))
        .code,
      409,
    );
    assert.equal(creates, 0);
    const handed = await post("/handoff", input);
    assert.equal(handed.code, 200);
    assert.equal(handed.status, "ready");
    assert.match(handed.checkout_url, /sandbox-cpp\.iyzipay\.com/);
    assert.equal(creates, 1);
    assert.equal(
      (await post("/handoff", input)).checkout_url,
      handed.checkout_url,
    );
    assert.equal(creates, 1);
    assert.equal((await post("/mutate", {})).code, 409);
    assert.equal(
      (await post("/complete", { cart_id: cart.id })).status,
      "pending",
    );
    assert.equal(
      (
        await db("order_cart")
          .where({ cart_id: cart.id })
          .whereNull("deleted_at")
      ).length,
      0,
    );
    settled = true;
    const completed = await post("/complete", { cart_id: cart.id });
    assert.equal(completed.code, 200);
    assert.equal(completed.status, "order");
    assert.equal(completed.order.total, 22);
    assert.ok(completed.order.display_id);
    assert.deepEqual(await post("/complete", { cart_id: cart.id }), completed);
    assert.equal(creates, 1);
    assert.ok(reads >= 2);
    assert.equal(
      (await post("/complete", { cart_id: cart.id }, "0".repeat(64))).code,
      403,
    );
    const uncertainCart = await cartService.createCarts({
      region_id: regions[0].id,
      sales_channel_id: channel.id,
      currency_code: "try",
      email: "uncertain-synthetic@example.test",
      shipping_address: {
        first_name: "Synthetic",
        last_name: "Uncertain",
        address_1: "Test only",
        city: "Istanbul",
        country_code: "tr",
        postal_code: "34000",
      },
    });
    const uncertainOwner = randomBytes(32).toString("hex");
    assert.equal(
      (await post("/bind", { cart_id: uncertainCart.id }, uncertainOwner))
        .status,
      "bound",
    );
    await cartService.addLineItems({
      cart_id: uncertainCart.id,
      title: product.title,
      variant_id: variant.id,
      product_id: product.id,
      quantity: 2,
      unit_price: 11,
      is_tax_inclusive: false,
      requires_shipping: true,
    });
    await cartService.addShippingMethods({
      cart_id: uncertainCart.id,
      name: option.name,
      shipping_option_id: option.id,
      amount: 0,
      is_tax_inclusive: false,
    });
    let uncertainSnapshot = await read(uncertainCart.id);
    const uncertainRevision = checkoutHash({
      email: uncertainSnapshot.email || "",
      address: [
        "first_name",
        "last_name",
        "address_1",
        "address_2",
        "city",
        "postal_code",
        "country_code",
        "phone",
      ].map((k) => uncertainSnapshot.shipping_address[k] || ""),
      items: uncertainSnapshot.items
        .map((i) => [i.id, i.variant_id, i.quantity, i.unit_price])
        .sort(),
      codes: [],
    });
    await cartService.updateCarts(uncertainCart.id, {
      metadata: { checkout_delivery_revision: uncertainRevision },
    });
    uncertainSnapshot = await read(uncertainCart.id);
    const uncertainInput = {
      ...input,
      cart_id: uncertainCart.id,
      delivery_revision: uncertainRevision,
      price_revision: checkoutDisplayedPriceRevision(uncertainSnapshot),
    };
    uncertainNextCreate = true;
    const beforeUncertain = creates;
    assert.equal(
      (await post("/handoff", uncertainInput, uncertainOwner)).status,
      "review",
    );
    assert.equal(creates, beforeUncertain + 1);
    assert.equal(
      (await post("/handoff", uncertainInput, uncertainOwner)).status,
      "review",
    );
    assert.equal(creates, beforeUncertain + 1);
    assert.equal(
      (
        await db("gateway_checkout")
          .where({ cart_id: uncertainCart.id })
          .first()
      ).state,
      "needs_review",
    );
    return {
      owned_http_handoff: true,
      exact_cart_projection: true,
      ready_replay_without_duplicate_form: true,
      frozen_http_cart: true,
      unpaid_return_pending: true,
      uncertain_handoff_blocks_retry: true,
      native_order_and_receipt_replay: true,
      api_transport: "synthetic",
    };
  } finally {
    if (server) await new Promise((ok) => server.close(ok));
    provider.client_ = oldClient;
    globalThis.fetch = oldFetch;
    for (const [key, value] of Object.entries(prior))
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
  }
};
