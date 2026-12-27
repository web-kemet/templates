const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const backend = createRequire(
  require("node:path").resolve("apps/backend/package.json"),
);
const base = "../apps/backend/.medusa/server/src/";
const { emailProviderConfiguration, notificationModuleConfiguration } = require(
  base + "lib/email-provider-configuration.js",
);
const {
  emailNotification,
  sendOrderNotification,
  sendConfidentialNotification,
} = require(base + "lib/send-rendered-email.js");
const Brevo = require(base + "modules/brevo-notifications/service.js").default;
const Sendgrid = require(
  base + "modules/sendgrid-notifications/service.js",
).default;
const { AbstractNotificationProviderService } = backend(
  "@medusajs/framework/utils",
);
const message = {
  subject: "Confirmation تأكيد",
  textContent: "Plain text",
  htmlContent: "<p>نص آمن</p>",
};
const env = {
  MERCHANT_EMAIL_PROVIDER: "brevo",
  BREVO_API_KEY: "synthetic-brevo",
  MERCHANT_EMAIL_FROM: "sender@example.test",
};
const logger = { info() {}, warn() {}, error() {}, debug() {}, log() {} };
test("one provider per deployment, only selected credentials required, disabled production has no sink", () => {
  assert.equal(emailProviderConfiguration(env).provider, "brevo");
  assert.equal(
    emailProviderConfiguration({
      ...env,
      MERCHANT_EMAIL_PROVIDER: "sendgrid",
      BREVO_API_KEY: "",
      SENDGRID_API_KEY: "SG.synthetic",
    }).provider,
    "sendgrid",
  );
  for (const patch of [
    { MERCHANT_EMAIL_PROVIDER: "smtp" },
    { MERCHANT_EMAIL_PROVIDER: "sendgrid" },
    { MERCHANT_EMAIL_FROM: "bad\r\nfrom" },
    { BREVO_API_KEY: "" },
  ])
    assert.throws(() => emailProviderConfiguration({ ...env, ...patch }));
  assert.deepEqual(
    notificationModuleConfiguration({ NODE_ENV: "production" }),
    [],
  );
  assert.equal(
    notificationModuleConfiguration({ NODE_ENV: "development" })[0].options
      .providers[0].id,
    "dev-sink",
  );
  for (const provider of ["brevo", "sendgrid"]) {
    const config = notificationModuleConfiguration({
      ...env,
      ORDER_EMAIL_ENABLED: "true",
      MERCHANT_EMAIL_PROVIDER: provider,
      SENDGRID_API_KEY: "SG.synthetic",
    });
    assert.equal(config.length, 1);
    assert.equal(config[0].options.providers.length, 1);
    assert.equal(
      config[0].options.providers[0].resolve,
      `./src/modules/${provider}-notifications`,
    );
  }
});
test("Brevo is a native Medusa provider; invalid channels/overrides never send and upstream errors are redacted", async () => {
  const old = global.fetch;
  let calls = 0;
  try {
    const provider = new Brevo(
      {},
      { apiKey: "synthetic", from: "sender@example.test" },
    );
    assert.ok(provider instanceof AbstractNotificationProviderService);
    global.fetch = async (url, options) => {
      calls++;
      assert.equal(url, "https://api.brevo.com/v3/smtp/email");
      const body = JSON.parse(options.body);
      assert.equal(body.textContent, message.textContent);
      assert.equal(body.htmlContent, message.htmlContent);
      return new Response("{}", { status: 201 });
    };
    await provider.send(emailNotification("buyer@example.test", message));
    assert.equal(calls, 1);
    for (const patch of [
      { channel: "sms" },
      { template: "external-template" },
      { from: "other@example.test" },
      { provider_data: { cc: "other@example.test" } },
      { attachments: [{}] },
    ])
      await assert.rejects(
        provider.send({
          ...emailNotification("buyer@example.test", message),
          ...patch,
        }),
        (e) => e.message === "Email delivery unavailable",
      );
    assert.equal(calls, 1);
    global.fetch = async () => {
      throw Error("secret upstream payload");
    };
    await assert.rejects(
      provider.send(emailNotification("buyer@example.test", message)),
      (e) => e.message === "Email delivery unavailable",
    );
  } finally {
    global.fetch = old;
  }
});
test("SendGrid uses isolated official SDK clients with bounded sends, sanitized failures and no Brevo fallback", async () => {
  const sdk = backend("@sendgrid/mail");
  const probe = new sdk.MailService();
  const prototype = Object.getPrototypeOf(probe.client);
  const original = prototype.request;
  const oldFetch = global.fetch;
  const calls = [];
  let failing = false;
  try {
    global.fetch = async () => assert.fail("must not fall back to Brevo");
    prototype.request = async function (request) {
      if (failing)
        throw {
          code: 400,
          response: {
            body: { errors: [{ message: "recipient/credential-sensitive" }] },
          },
        };
      calls.push({ auth: this.auth, body: request.body });
      assert.equal(request.method, "POST");
      assert.equal(request.url, "/v3/mail/send");
      assert.equal(this.defaultRequest.timeout, 10000);
      assert.ok(
        request.body.content.some(
          (c) => c.type === "text/html" && c.value === message.htmlContent,
        ),
      );
      assert.ok(
        request.body.content.some(
          (c) => c.type === "text/plain" && c.value === message.textContent,
        ),
      );
      return [{ statusCode: 202, headers: {} }, {}];
    };
    const orderProvider = new Sendgrid(
      { logger },
      { apiKey: "SG.synthetic-order", from: "sender@example.test" },
    );
    const customerProvider = new Sendgrid(
      { logger },
      { apiKey: "SG.synthetic-customer", from: "security@example.test" },
    );
    assert.ok(orderProvider instanceof AbstractNotificationProviderService);
    await Promise.all([
      orderProvider.send(emailNotification("buyer@example.test", message)),
      customerProvider.send(emailNotification("buyer@example.test", message)),
    ]);
    await orderProvider.send(emailNotification("buyer@example.test", message));
    assert.deepEqual(
      calls.map((c) => c.auth),
      [
        "Bearer SG.synthetic-order",
        "Bearer SG.synthetic-customer",
        "Bearer SG.synthetic-order",
      ],
    );
    assert.deepEqual(
      calls.map((c) => c.body.from.email),
      ["sender@example.test", "security@example.test", "sender@example.test"],
    );
    for (const patch of [
      { channel: "sms" },
      { from: "override@example.test" },
      { provider_data: { cc: "other@example.test" } },
    ])
      await assert.rejects(
        orderProvider.send({
          ...emailNotification("buyer@example.test", message),
          ...patch,
        }),
        (e) => e.message === "Email delivery unavailable",
      );
    assert.equal(calls.length, 3);
    failing = true;
    await assert.rejects(
      orderProvider.send(emailNotification("buyer@example.test", message)),
      (e) => e.message === "Email delivery unavailable",
    );
  } finally {
    prototype.request = original;
    global.fetch = oldFetch;
  }
});
test("order consumer uses public Medusa notification API and treats pending/failure as uncertain", async () => {
  let n;
  const scope = {
    resolve(name) {
      assert.equal(name, "notification");
      return {
        async createNotifications(value) {
          n = value;
          return { ...value, status: "success", provider_id: "brevo" };
        },
      };
    },
  };
  await sendOrderNotification(
    scope,
    "buyer@example.test",
    message,
    "order_test",
    { provider: "brevo", from: "sender@example.test" },
  );
  assert.equal(n.idempotency_key, "paid-receipt-v1:order_test");
  assert.equal(n.content.html, message.htmlContent);
  await assert.rejects(
    sendOrderNotification(
      {
        resolve() {
          return {
            async createNotifications() {
              return { status: "success", provider_id: "dev-sink" };
            },
          };
        },
      },
      "buyer@example.test",
      message,
      "order_test",
      { provider: "brevo", from: "sender@example.test" },
    ),
  );
  for (const status of ["pending", "failure", undefined])
    await assert.rejects(
      sendOrderNotification(
        {
          resolve() {
            return {
              async createNotifications() {
                return { status };
              },
            };
          },
        },
        "buyer@example.test",
        message,
        "order_test",
        { provider: "brevo", from: "sender@example.test" },
      ),
    );
});
test("confidential recovery uses selected Medusa provider without persisting a native notification", async () => {
  const keys = [
    "MERCHANT_EMAIL_PROVIDER",
    "SENDGRID_API_KEY",
    "MERCHANT_EMAIL_FROM",
  ];
  const old = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  const sdk = backend("@sendgrid/mail");
  const prototype = Object.getPrototypeOf(new sdk.MailService().client);
  const original = prototype.request;
  let calls = 0;
  try {
    Object.assign(process.env, {
      MERCHANT_EMAIL_PROVIDER: "sendgrid",
      SENDGRID_API_KEY: "SG.synthetic",
      MERCHANT_EMAIL_FROM: "sender@example.test",
    });
    prototype.request = async function (request) {
      calls++;
      assert.ok(JSON.stringify(request.body).includes("private-token"));
      return [{ statusCode: 202, headers: {} }, {}];
    };
    await sendConfidentialNotification("buyer@example.test", {
      ...message,
      htmlContent: "<p>private-token</p>",
    });
    assert.equal(calls, 1);
  } finally {
    prototype.request = original;
    for (const [k, v] of Object.entries(old)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

test("customer auth requires isolated bridge/origin and lifecycle notices require deliberate nonoverlapping rollout", () => {
  const { customerEmailConfiguration } = require(
    base + "lib/customer-email/configuration.js",
  );
  const { lifecycleEmailConfiguration, lifecycleMessage } = require(
    base + "lib/customer-lifecycle-email.js",
  );
  const config = {
    ...env,
    CUSTOMER_AUTH_EMAIL_ENABLED: "true",
    CUSTOMER_AUTH_SECURITY_ENABLED: "true",
    REDIS_URL: "redis://localhost",
    CUSTOMER_AUTH_BRIDGE_SECRET: "independent-customer-bridge-123456789",
    CUSTOMER_STOREFRONT_ORIGIN: "https://store.example.test",
  };
  assert.equal(
    customerEmailConfiguration(config).origin,
    "https://store.example.test",
  );
  for (const patch of [
    { CUSTOMER_AUTH_SECURITY_ENABLED: "false" },
    { CUSTOMER_STOREFRONT_ORIGIN: "http://store.example.test" },
    { CUSTOMER_STOREFRONT_ORIGIN: "https://store.example.test/path" },
    { MERCHANT_AUTH_BRIDGE_SECRET: config.CUSTOMER_AUTH_BRIDGE_SECRET },
  ])
    assert.throws(() => customerEmailConfiguration({ ...config, ...patch }));
  const rollout = {
    ...env,
    CUSTOMER_LIFECYCLE_EMAIL_ENABLED: "true",
    CUSTOMER_LIFECYCLE_EMAIL_START_AT: "2026-12-09T12:00:00.000Z",
    ORDER_EMAIL_STORE_NAME: "Store",
  };
  assert.equal(lifecycleEmailConfiguration(rollout).provider, "brevo");
  for (const patch of [
    { CUSTOMER_LIFECYCLE_EMAIL_START_AT: "" },
    { ORDER_SHIPMENT_EMAIL_ENABLED: "true" },
    { ORDER_REFUND_EMAIL_ENABLED: "true" },
  ])
    assert.throws(() => lifecycleEmailConfiguration({ ...rollout, ...patch }));
  const msg = lifecycleMessage(
    {
      kind: "refund_recorded",
      display_id: 12,
      event_at: "2026-12-09T12:00:00Z",
      locale: "ar",
      currency_code: "usd",
      amount: "10.01",
    },
    "<Store>",
  );
  assert.ok(msg.htmlContent.includes("&lt;Store&gt;"));
  assert.ok(msg.textContent.includes("10.01 USD"));
  assert.ok(!msg.htmlContent.includes("<Store>"));
});
