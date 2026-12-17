// Real Medusa module/registry + official SendGrid adapter. SDK transport is synthetic; no remote mail.
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const {
  ContainerRegistrationKeys,
  Modules,
} = require("@medusajs/framework/utils");
exports.default = async function ({ container }) {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const sdkRequire = createRequire(
    require.resolve("@medusajs/notification-sendgrid/package.json"),
  );
  const sdk = sdkRequire("@sendgrid/mail"),
    original = sdk.client;
  let calls = 0;
  try {
    sdk.setClient({
      setApiKey() {},
      async request(request) {
        calls++;
        assert.equal(request.url, "/v3/mail/send");
        assert.equal(request.body.from.email, "sender@example.test");
        return [{ statusCode: 202, headers: {} }, {}];
      },
    });
    const notifications = container.resolve(Modules.NOTIFICATION);
    const data = {
      to: "buyer@example.test",
      channel: "email",
      template: "merchant-rendered-v1",
      idempotency_key: "native-sendgrid-fixture",
      content: {
        subject: "Synthetic confirmation",
        text: "Test only",
        html: "<p>اختبار</p>",
      },
    };
    const sent = await notifications.createNotifications(data);
    assert.equal(sent.status, "success");
    assert.equal(sent.provider_id, "sendgrid");
    assert.equal(calls, 1);
    await notifications.createNotifications(data);
    assert.equal(calls, 1);
    assert.equal(
      Number(
        (
          await db("notification")
            .where({ idempotency_key: data.idempotency_key })
            .count("* as n")
            .first()
        ).n,
      ),
      1,
    );
    assert.ok(
      await db("notification")
        .where({ provider_id: "brevo", status: "success" })
        .first(),
    );
    console.log(
      "Medusa provider switch acceptance PASS: Brevo history retained, SendGrid registered through native module, official SDK synthetic acceptance, same-key native replay no extra send; no live email",
    );
  } finally {
    sdk.setClient(original);
  }
};
