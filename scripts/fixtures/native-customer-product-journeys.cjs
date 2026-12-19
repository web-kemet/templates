// Focused native integration in the existing disposable schema runner, no external provider calls.
const assert = require("node:assert/strict");
const {
  Modules,
  ContainerRegistrationKeys,
  generateJwtToken,
} = require("@medusajs/framework/utils");
const {
  createPromotionsWorkflow,
  createCustomerAccountWorkflow,
} = require("@medusajs/medusa/core-flows");
exports.default = async function ({ container }) {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  const base = process.env.CHECKOUT_MERCHANT_MODULE_ROOT,
    lib = (n) => require(base + "/lib/" + n + ".js");
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION),
    promotions = container.resolve(Modules.PROMOTION),
    orders = container.resolve(Modules.ORDER),
    customers = container.resolve(Modules.CUSTOMER);
  const beforeStock = await db("inventory_level").orderBy("id"),
    beforeRefunds = await db("refund").orderBy("id");
  await require("./native-password-change.cjs")({ container, lib });
  const { consumeAuthBudgets } = lib("auth-abuse");
  const abuseKey = "auth-abuse:native-atomic-counter";
  const decisions = await Promise.all(
    Array.from({ length: 12 }, () =>
      consumeAuthBudgets(container, [{ key: abuseKey, max: 3, seconds: 900 }]),
    ),
  );
  assert.equal(decisions.filter((d) => d.allowed).length, 3);
  const charged = await db("merchant_email_limit")
    .where({ id: abuseKey })
    .first();
  assert.equal(charged.count, 3);
  await consumeAuthBudgets(container, [
    { key: abuseKey, max: 3, seconds: 900 },
  ]);
  assert.equal(
    new Date(
      (await db("merchant_email_limit").where({ id: abuseKey }).first())
        .expires_at,
    ).getTime(),
    new Date(charged.expires_at).getTime(),
  );
  await db("merchant_email_limit")
    .where({ id: abuseKey })
    .update({ expires_at: new Date(Date.now() - 1000) });
  assert.equal(
    (
      await consumeAuthBudgets(container, [
        { key: abuseKey, max: 3, seconds: 900 },
      ])
    ).allowed,
    true,
  );
  assert.equal(
    (await db("merchant_email_limit").where({ id: abuseKey }).first()).count,
    1,
  );
  console.log(
    "PASS: shared auth atomic quota under concurrency, denial without extending expiry and recovery after expiry.",
  );
  // Registration interruptions: native identity first, completion independently retryable.
  const registration = lib("customer-registration"),
    regAuth = container.resolve(Modules.AUTH);
  const regEmail = "registration-interrupted@example.test",
    regPassword = "native-reg-test-private-123456";
  const reg = await regAuth.register("emailpass", {
    body: { email: regEmail, password: regPassword },
  });
  assert.ok(reg.authIdentity?.id);
  const regId = reg.authIdentity.id;
  const regProfile = { first_name: "First", last_name: "Attempt" };
  const completed = await Promise.all([
    registration.completeCustomerRegistration(container, regId, regProfile),
    registration.completeCustomerRegistration(container, regId, regProfile),
  ]);
  assert.equal(completed[0].customer_id, completed[1].customer_id);
  assert.equal(
    (await customers.listCustomers({ email: regEmail }, { take: 10 })).length,
    1,
  );
  const replay = await registration.completeCustomerRegistration(
    container,
    regId,
    { first_name: "Must not", last_name: "Overwrite" },
  );
  assert.equal(replay.customer_id, completed[0].customer_id);
  assert.equal(
    (await customers.retrieveCustomer(replay.customer_id)).first_name,
    "First",
  );
  const regLogin = await regAuth.authenticate("emailpass", {
    body: { email: regEmail, password: regPassword },
  });
  assert.equal(
    regLogin.authIdentity.app_metadata.customer_id,
    replay.customer_id,
  );
  assert.equal(
    (
      await regAuth.authenticate("emailpass", {
        body: { email: regEmail, password: "wrong-password" },
      })
    ).success,
    false,
  );
  const uncertainEmail = "registration-uncertain@example.test";
  const uncertain = await regAuth.register("emailpass", {
    body: { email: uncertainEmail, password: regPassword },
  });
  await regAuth.updateAuthIdentities({
    id: uncertain.authIdentity.id,
    app_metadata: { platform_registration_started: true },
  });
  await assert.rejects(
    registration.completeCustomerRegistration(
      container,
      uncertain.authIdentity.id,
      regProfile,
    ),
  );
  assert.equal(
    (await customers.listCustomers({ email: uncertainEmail }, { take: 2 }))
      .length,
    0,
  );
  const merchantReg = await regAuth.register("emailpass", {
    body: {
      email: "registration-merchant-bound@example.test",
      password: regPassword,
    },
  });
  await regAuth.updateAuthIdentities({
    id: merchantReg.authIdentity.id,
    app_metadata: { user_id: "user_not_customer" },
  });
  await assert.rejects(
    registration.completeCustomerRegistration(
      container,
      merchantReg.authIdentity.id,
      regProfile,
    ),
  );
  const conflictEmail = "registration-conflict@example.test";
  const conflict = await regAuth.register("emailpass", {
    body: { email: conflictEmail, password: regPassword },
  });
  const existing = await customers.createCustomers({
    email: conflictEmail,
    has_account: true,
    first_name: "Unrelated",
  });
  await assert.rejects(
    registration.completeCustomerRegistration(
      container,
      conflict.authIdentity.id,
      regProfile,
    ),
  );
  const conflictIdentity = await regAuth.retrieveAuthIdentity(
    conflict.authIdentity.id,
  );
  assert.equal(conflictIdentity.app_metadata.customer_id, undefined);
  assert.equal(
    (await customers.retrieveCustomer(existing.id)).first_name,
    "Unrelated",
  );
  console.log(
    "PASS: registration identity interruption, concurrent completion, lost-response replay, no profile overwrite, password failure, uncertain stop and no email-based account binding.",
  );
  const code = "WINDOW_NATIVE_" + Date.now();
  const {
    result: [promo],
  } = await createPromotionsWorkflow(container).run({
    input: {
      promotionsData: [
        {
          code,
          type: "standard",
          status: "active",
          is_automatic: false,
          campaign: {
            name: "Simple window",
            campaign_identifier: "offer-window-" + "b".repeat(32),
            starts_at: new Date(Date.now() + 3600000),
            ends_at: new Date(Date.now() + 7200000),
          },
          application_method: {
            type: "percentage",
            target_type: "order",
            allocation: "across",
            value: 15,
          },
        },
      ],
    },
  });
  const active = () => promotions.listActivePromotions({ code });
  assert.equal((await active()).length, 0);
  const [saved] = await promotions.listPromotions(
    { id: promo.id },
    { relations: ["campaign"] },
  );
  await promotions.updateCampaigns({
    id: saved.campaign.id,
    starts_at: new Date(Date.now() - 3600000),
  });
  assert.equal((await active()).length, 1);
  await promotions.updateCampaigns({
    id: saved.campaign.id,
    ends_at: new Date(Date.now() - 1),
  });
  assert.equal((await active()).length, 0);
  console.log(
    "Native discount window PASS: future excluded, current eligible, expired excluded without a scheduler worker",
  );

  const customer = await customers.createCustomers({
      email: "journey-owner@example.test",
      has_account: true,
    }),
    other = await customers.createCustomers({
      email: "journey-owner@example.test",
    });
  const order = await orders.createOrders({
    customer_id: customer.id,
    email: customer.email,
    currency_code: "usd",
    no_notification: false,
    items: [
      {
        title: "Owned item",
        quantity: 2,
        unit_price: 10.01,
        is_tax_inclusive: false,
      },
    ],
    metadata: { secret: "MUST_NOT_LEAK" },
  });
  await db("order")
    .where({ id: order.id })
    .update({ created_at: new Date("2001-01-02T12:00:00.000Z") });
  const detail = await lib("customer-orders").readCustomerOrder(
    container,
    customer.id,
    order.id,
  );
  assert.equal(detail.order.current_total, "20.02");
  assert.equal(detail.items.length, 1);
  assert.ok(!JSON.stringify(detail).includes("MUST_NOT_LEAK"));
  await assert.rejects(
    lib("customer-orders").readCustomerOrder(container, other.id, order.id),
  );
  process.env.CUSTOMER_RETURNS_ENABLED = "true";
  process.env.MERCHANT_RETURNS_ENABLED = "true";
  await assert.rejects(
    lib("customer-orders").requestCustomerReturn(
      container,
      other.id,
      order.id,
      { line_item_id: detail.items[0].id, quantity: 1 },
    ),
  );
  await assert.rejects(
    lib("customer-orders").requestCustomerReturn(
      container,
      customer.id,
      order.id,
      { line_item_id: detail.items[0].id, quantity: 1 },
    ),
  );
  const analytics = await lib("merchant-analytics").merchantAnalytics(
    container,
    {
      format: "csv",
      preset: "custom",
      from: "2001-01-02",
      to: "2001-01-02",
      timezone: "America/New_York",
    },
  );
  assert.equal(analytics.accounting.count, 1);
  assert.equal(analytics.daily[0].totals[1], "20.02");
  assert.equal(analytics.accounting.summary[0][0], "usd");
  console.log(
    "Native customer order/analytics PASS: customer-ID ownership (including same email), no metadata leak, unshipped return rejected, exact currency-separated totals and local-day grouping",
  );

  process.env.CUSTOMER_AUTH_EMAIL_ENABLED = "true";
  process.env.CUSTOMER_AUTH_SECURITY_ENABLED = "true";
  process.env.CUSTOMER_AUTH_BRIDGE_SECRET =
    "synthetic-customer-auth-bridge-independent-123456";
  process.env.CUSTOMER_STOREFRONT_ORIGIN = "https://store.example.test";
  process.env.REDIS_URL = "redis://synthetic-config-only";
  process.env.MERCHANT_EMAIL_PROVIDER = "brevo";
  process.env.BREVO_API_KEY = "synthetic-native-no-network";
  process.env.MERCHANT_EMAIL_FROM = "sender@example.test";
  const auth = container.resolve(Modules.AUTH),
    bus = container.resolve(Modules.EVENT_BUS),
    oldEmit = bus.emit;
  const authEmail = "journey-auth@example.test",
    password = "synthetic-old-password-123",
    changed = "synthetic-new-password-456";
  const registered = await auth.register("emailpass", {
    body: { email: authEmail, password },
  });
  assert.ok(registered.success);
  await createCustomerAccountWorkflow(container).run({
    input: {
      authIdentityId: registered.authIdentity.id,
      customerData: { email: authEmail, first_name: "Native" },
    },
  });
  const identity = await auth.retrieveAuthIdentity(registered.authIdentity.id),
    customerId = identity.app_metadata.customer_id;
  const { http } = container.resolve(
    ContainerRegistrationKeys.CONFIG_MODULE,
  ).projectConfig;
  const bearer = generateJwtToken(
    {
      actor_id: customerId,
      actor_type: "customer",
      auth_identity_id: identity.id,
    },
    { secret: http.jwtSecret, expiresIn: "1h" },
  );
  const mail = [];
  bus.emit = async function (event) {
    if (event.name === "customer.account_email_requested") {
      mail.push(event.data);
      return;
    }
    return oldEmit.call(this, event);
  };
  const handler = require(
    base + "/api/integrations/customer-auth/route.js",
  ).POST;
  async function invoke(body, token) {
    const res = {
      statusCode: 200,
      setHeader() {},
      status(n) {
        this.statusCode = n;
        return this;
      },
      json(v) {
        this.body = v;
        return this;
      },
    };
    await handler(
      {
        scope: container,
        headers: {
          "x-customer-auth-bridge": process.env.CUSTOMER_AUTH_BRIDGE_SECRET,
          ...(token ? { authorization: "Bearer " + token } : {}),
        },
        body,
      },
      res,
    );
    return res;
  }
  try {
    assert.equal(
      (await invoke({ operation: "verify-request", locale: "ar" }, bearer))
        .statusCode,
      202,
    );
    assert.equal(mail.length, 1);
    const config = lib(
      "customer-email/configuration",
    ).customerEmailConfiguration();
    const verify = lib("merchant-email/queue").openMerchantMail(
      mail.pop(),
      config,
    );
    assert.equal(
      (await invoke({ operation: "verify-confirm", token: verify.token }))
        .statusCode,
      200,
    );
    assert.equal(
      (await invoke({ operation: "verify-confirm", token: verify.token }))
        .statusCode,
      400,
    );
    const record = await db("auth_verification")
      .where({ entity_type: "customer_email", auth_identity_id: identity.id })
      .first();
    assert.ok(record.verified_at);
    assert.equal(
      (await invoke({ operation: "reset-request", email: authEmail }))
        .statusCode,
      202,
    );
    assert.equal(mail.length, 1);
    const reset = lib("merchant-email/queue").openMerchantMail(
      mail.pop(),
      config,
    );
    assert.equal(
      (
        await invoke(
          { operation: "reset-confirm", password: changed },
          reset.token,
        )
      ).statusCode,
      200,
    );
    assert.equal(
      (
        await invoke(
          { operation: "reset-confirm", password: password },
          reset.token,
        )
      ).statusCode,
      400,
    );
    assert.equal(
      (
        await auth.authenticate("emailpass", {
          body: { email: authEmail, password: changed },
        })
      ).success,
      true,
    );
    const res = {
      statusCode: 200,
      status(n) {
        this.statusCode = n;
        return this;
      },
      json() {
        return this;
      },
    };
    let next = false;
    await lib("customer-email/session-fence").customerSessionFence(
      { scope: container, headers: { authorization: "Bearer " + bearer } },
      res,
      () => {
        next = true;
      },
    );
    assert.equal(res.statusCode, 401);
    assert.equal(next, false);
    assert.ok(
      await db("merchant_session_fence")
        .where({ id: "customer:" + identity.id })
        .first(),
    );
    await auth.updateAuthIdentities({
      id: identity.id,
      app_metadata: {
        ...identity.app_metadata,
        user_id: "user_neverResetViaCustomer",
      },
    });
    await assert.rejects(
      lib("customer-email/service").customerEmailIdentity(container, authEmail),
    );
    await auth.updateAuthIdentities({
      id: identity.id,
      app_metadata: identity.app_metadata,
    });
    assert.equal(
      (
        await invoke({
          operation: "reset-request",
          email: "unknown@example.test",
        })
      ).statusCode,
      202,
    );
    assert.equal(mail.length, 0);
  } finally {
    bus.emit = oldEmit;
  }
  console.log(
    "Native customer security PASS: actual auth verification/reset, encrypted queue, single-use tokens, native password change, durable stale-session rejection and generic unknown-account response; external email synthetic",
  );

  const cutoff = new Date().toISOString();
  process.env.CUSTOMER_LIFECYCLE_EMAIL_ENABLED = "true";
  process.env.CUSTOMER_LIFECYCLE_EMAIL_START_AT = cutoff;
  process.env.ORDER_EMAIL_STORE_NAME = "Native Store";
  process.env.ORDER_SHIPMENT_EMAIL_ENABLED = "false";
  process.env.ORDER_REFUND_EMAIL_ENABLED = "false";
  const notification = container.resolve(Modules.NOTIFICATION),
    oldSend = notification.createNotifications;
  let sends = 0;
  notification.createNotifications = async () => {
    sends++;
    return { status: "success", provider_id: "brevo" };
  };
  try {
    await db("customer_return_request").insert({
      id: "f".repeat(32),
      order_id: order.id,
      customer_id: customer.id,
      line_item_id: detail.items[0].id,
      quantity: 1,
    });
    assert.equal(
      (await lib("customer-lifecycle-email").dispatchLifecycleEmail(container))
        .state,
      "accepted",
    );
    assert.equal(
      (await lib("customer-lifecycle-email").dispatchLifecycleEmail(container))
        .state,
      "idle",
    );
    assert.equal(sends, 1);
    const second = await orders.createOrders({
      customer_id: customer.id,
      email: customer.email,
      currency_code: "usd",
      no_notification: false,
      items: [{ title: "Second item", quantity: 1, unit_price: 5 }],
    });
    const [line] = await db("order_item").where({ order_id: second.id });
    await db("customer_return_request").insert({
      id: "e".repeat(32),
      order_id: second.id,
      customer_id: customer.id,
      line_item_id: line.item_id,
      quantity: 1,
    });
    notification.createNotifications = async () => {
      sends++;
      throw Error("lost response");
    };
    assert.equal(
      (await lib("customer-lifecycle-email").dispatchLifecycleEmail(container))
        .state,
      "unknown",
    );
    assert.equal(
      (await lib("customer-lifecycle-email").dispatchLifecycleEmail(container))
        .state,
      "idle",
    );
    assert.equal(sends, 2);
    await assert.rejects(
      db("customer_lifecycle_notice")
        .where({ id: "request:" + "f".repeat(32) })
        .del(),
    );
    await assert.rejects(
      db("customer_lifecycle_notice")
        .where({ id: "request:" + "f".repeat(32) })
        .update({ state: "unknown" }),
    );
    await assert.rejects(
      db("customer_return_request")
        .where({ id: "e".repeat(32) })
        .del(),
    );
  } finally {
    notification.createNotifications = oldSend;
  }
  assert.deepEqual(await db("inventory_level").orderBy("id"), beforeStock);
  assert.deepEqual(await db("refund").orderBy("id"), beforeRefunds);
  console.log(
    "Native lifecycle notices PASS: event claim/deduplication, durable lost-response state, no automatic resend and no stock/refund effects; notification transport synthetic",
  );
};
