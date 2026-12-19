// Disposable native schema only. Real HTTP routes/auth; only payment/email transport is synthetic.
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { join } = require("node:path");
const { writeFile } = require("node:fs/promises");
const { spawn } = require("node:child_process");
const {
  Modules,
  ContainerRegistrationKeys,
} = require("@medusajs/framework/utils");
module.exports = async function ({ container, value, channelId, root }) {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  const savedEnv = { ...process.env };
  const lifecycleStart = new Date().toISOString();
  const base = process.env.CHECKOUT_MERCHANT_MODULE_ROOT;
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const beforeStock = await db("inventory_level").orderBy("id");
  const beforePayment = await db("payment").where({ id: value.p.id }).first();
  const beforeCaptures = await db("capture")
    .where({ payment_id: value.p.id })
    .orderBy("id");
  const auth = container.resolve(Modules.AUTH);
  const password = "disposable-browser-password-123456";
  const merchant = await container.resolve(Modules.USER).createUsers({
    email: "browser-merchant@example.test",
    first_name: "Browser",
  });
  const customer = await container
    .resolve(Modules.CUSTOMER)
    .retrieveCustomer(value.customer_id);
  for (const [email, field, id] of [
    [merchant.email, "user_id", merchant.id],
    [customer.email, "customer_id", customer.id],
  ]) {
    const registration = await auth.register("emailpass", {
      body: { email, password },
    });
    assert.equal(registration.success, true);
    await auth.updateAuthIdentities({
      id: registration.authIdentity.id,
      app_metadata: { ...registration.authIdentity.app_metadata, [field]: id },
    });
  }
  const { result: keys } = await require("@medusajs/medusa/core-flows")
    .createApiKeysWorkflow(container)
    .run({
      input: {
        api_keys: [
          {
            title: "Disposable browser",
            type: "publishable",
            created_by: merchant.id,
          },
        ],
      },
    });
  const key = keys[0];
  await container.resolve(ContainerRegistrationKeys.LINK).create({
    [Modules.API_KEY]: { publishable_key_id: key.id },
    [Modules.SALES_CHANNEL]: { sales_channel_id: channelId },
  });
  Object.assign(process.env, {
    GATEWAY_SETTINGS_DRAFT_ENABLED: "true",
    GATEWAY_SETTINGS_OWNER_IDS: merchant.id,
    MERCHANT_DASHBOARD_ORIGIN: "https://dashboard.example.test",
    CUSTOMER_RETURNS_ENABLED: "true",
    MERCHANT_PARTIAL_REFUND_PREVIEW_ENABLED: "true",
    MERCHANT_PARTIAL_REFUNDS_ENABLED: "true",
    MERCHANT_RETURNS_ENABLED: "true",
  });
  const nativeRequire = createRequire(
    require.resolve("@medusajs/medusa/package.json"),
  );
  const express = nativeRequire("express"),
    app = express();
  app.use((req, res, next) => {
    req.scope = container.createScope();
    req.requestId = require("node:crypto").randomUUID();
    req.request_context = { ip_address: req.socket.remoteAddress };
    next();
  });
  const { shutdown } = await require("@medusajs/framework/http").expressLoader({
    app,
    container,
  });
  await nativeRequire("./dist/loaders/api.js").default({
    app,
    container,
    plugins: [{ resolve: base }],
  });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "0.0.0.0", () => resolve(s));
  });
  const fixture = join(process.cwd(), "shared-browser-private.json");
  await writeFile(
    fixture,
    JSON.stringify({
      backend: `http://127.0.0.1:${server.address().port}`,
      publishableKey: key.token,
      merchant: { email: merchant.email, password },
      customer: { email: customer.email, password },
      orderId: value.order.id,
    }),
    { mode: 0o600 },
  );
  try {
    await new Promise((resolve, reject) => {
      const child = spawn(
        process.execPath,
        [join(root, "scripts/test-shared-order-browser.mjs"), fixture],
        {
          cwd: root,
          env: { PATH: process.env.PATH, HOME: process.env.HOME },
          stdio: ["ignore", "inherit", "inherit"],
        },
      );
      child.once("error", reject);
      child.once("exit", (code) =>
        code === 0 ? resolve() : reject(Error("Shared backend browser failed")),
      );
    });
    const effects = await db("merchant_partial_refund_effect").where({
      order_id: value.order.id,
    });
    assert.equal(effects.length, 1);
    assert.equal(
      Number(
        (await db("order_summary").where({ order_id: value.order.id }).first())
          .totals.refunded_total,
      ),
      11,
    );
    const detail = await require(
      base + "/lib/customer-orders.js",
    ).readCustomerOrder(container, customer.id, value.order.id);
    assert.equal(detail.refunds[0].status, "recorded");
    assert.deepEqual(await db("inventory_level").orderBy("id"), beforeStock);
    assert.deepEqual(
      await db("payment").where({ id: value.p.id }).first(),
      beforePayment,
    );
    assert.deepEqual(
      await db("capture").where({ payment_id: value.p.id }).orderBy("id"),
      beforeCaptures,
    );
    Object.assign(process.env, {
      MERCHANT_EMAIL_PROVIDER: "brevo",
      CUSTOMER_LIFECYCLE_EMAIL_ENABLED: "true",
      CUSTOMER_LIFECYCLE_EMAIL_START_AT: lifecycleStart,
      ORDER_SHIPMENT_EMAIL_ENABLED: "false",
      ORDER_REFUND_EMAIL_ENABLED: "false",
      ORDER_EMAIL_STORE_NAME: "Shared browser store",
      BREVO_API_KEY: "synthetic-native-email-only",
      MERCHANT_EMAIL_FROM: "sender@example.test",
    });
    const { dispatchLifecycleEmail } = require(
      base + "/lib/customer-lifecycle-email.js",
    );
    const oldFetch = globalThis.fetch;
    let emails = 0;
    try {
      globalThis.fetch = async (url, options) => {
        if (String(url) !== "https://api.brevo.com/v3/smtp/email")
          return oldFetch(url, options);
        const body = JSON.parse(options.body);
        assert.ok(
          body.textContent.includes(
            "A return request is not an approval or refund",
          ),
        );
        emails++;
        return new Response("{}", { status: 201 });
      };
      for (let i = 0; i < 10; i++) {
        const result = await dispatchLifecycleEmail(container);
        if (result.state === "idle") break;
      }
      assert.equal(emails, 4);
      assert.equal((await dispatchLifecycleEmail(container)).state, "idle");
      const notices = await db("customer_lifecycle_notice")
        .where({ order_id: value.order.id })
        .orderBy("created_at");
      assert.deepEqual(
        notices.map((n) => n.kind),
        [
          "return_requested",
          "return_approve",
          "return_inspect",
          "refund_recorded",
        ],
      );
      assert.ok(notices.every((n) => n.state === "accepted"));
      for (const notice of notices) {
        const native = await db("notification")
          .where({ idempotency_key: "customer-lifecycle-v1:" + notice.id })
          .first();
        assert.equal(native.resource_id, value.order.id);
      }
    } finally {
      globalThis.fetch = oldFetch;
    }

    console.log(
      "Shared backend browser PASS: native password login for customer and sole configured merchant; customer return intake -> dashboard request/approve/inspect -> original-account partial refund -> customer recorded status; same native database, no route/auth mocks.",
    );
  } catch (error) {
    console.error(
      "Shared browser native return actions:",
      (
        await db("merchant_return_event")
          .where({ order_id: value.order.id })
          .orderBy("sequence")
      ).map((e) => e.action),
    );
    throw error;
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await shutdown();
    for (const key of Object.keys(process.env))
      if (!(key in savedEnv)) delete process.env[key];
    Object.assign(process.env, savedEnv);
  }
};
