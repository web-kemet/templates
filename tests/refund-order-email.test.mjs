import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(
  new URL("../apps/backend/package.json", import.meta.url),
);
const {
  refundEmailConfiguration,
} = require("./.medusa/server/src/lib/order-email/configuration.js");
const {
  refundResultMessage,
  dispatchRefundEmail,
} = require("./.medusa/server/src/lib/order-email/refund.js");
const env = {
  MERCHANT_EMAIL_PROVIDER: "brevo",
  BREVO_API_KEY: "synthetic-only",
  MERCHANT_EMAIL_FROM: "sender@example.test",
  ORDER_EMAIL_ENABLED: "true",
  ORDER_REFUND_EMAIL_ENABLED: "true",
  ORDER_REFUND_EMAIL_START_AT: "2026-12-01T00:00:00.000Z",
  ORDER_EMAIL_START_AT: "2026-12-01T00:00:00.000Z",
  ORDER_EMAIL_STORE_NAME: "Synthetic store",
  MERCHANT_TEST_CHECKOUT_ENABLED: "true",
  PAYMENT_CHECKOUT_STAGE: "isolated-staging",
};
test("refund notices have a separate strict staging gate and accounting cutoff", async () => {
  assert.equal(refundEmailConfiguration({}), null);
  assert.equal(
    refundEmailConfiguration(env).since,
    env.ORDER_REFUND_EMAIL_START_AT,
  );
  for (const patch of [
    { ORDER_REFUND_EMAIL_ENABLED: "yes" },
    { ORDER_EMAIL_ENABLED: "false" },
    { PAYMENT_CHECKOUT_STAGE: "production" },
    { ORDER_REFUND_EMAIL_START_AT: "" },
    { ORDER_REFUND_EMAIL_START_AT: "2026-02-30T00:00:00.000Z" },
  ])
    assert.throws(() => refundEmailConfiguration({ ...env, ...patch }));
  const old = process.env.ORDER_REFUND_EMAIL_ENABLED;
  process.env.ORDER_REFUND_EMAIL_ENABLED = "false";
  try {
    assert.equal(
      (
        await dispatchRefundEmail({
          resolve() {
            assert.fail("disabled must not resolve services");
          },
        })
      ).state,
      "disabled",
    );
  } finally {
    if (old === undefined) delete process.env.ORDER_REFUND_EMAIL_ENABLED;
    else process.env.ORDER_REFUND_EMAIL_ENABLED = old;
  }
});
test("refund/cancellation wording is bilingual, escaped and does not promise bank settlement", () => {
  const source = {
    order_id: "order_synthetic",
    refund_id: "synthetic",
    display_id: "<reference>",
    email: "buyer@example.test",
    locale: "en",
    currency: "usd",
    amount: "22.01",
    kind: "refund",
    completed_at: "2026-12-01T00:00:00.000Z",
  };
  const m = refundResultMessage(source, "<Store>");
  assert.ok(m.message.textContent.includes("Full refund recorded: 22.01 USD"));
  assert.ok(
    m.message.textContent.includes(
      "does not confirm funds have reached your account",
    ),
  );
  assert.ok(m.message.htmlContent.includes("&lt;Store&gt;"));
  assert.ok(m.message.htmlContent.includes("&lt;reference&gt;"));
  assert.ok(!m.message.subject.includes("canceled"));
  const canceled = refundResultMessage({ ...source, kind: "cancel" }, "Store");
  assert.ok(canceled.message.subject.includes("canceled"));
  const ar = refundResultMessage(
    { ...source, kind: "cancel", locale: "ar-SA" },
    "متجر",
  );
  assert.ok(ar.message.htmlContent.includes('dir="rtl"'));
  assert.ok(ar.message.subject.includes("إلغاء"));
  for (const patch of [
    { email: "bad" },
    { amount: "0" },
    { kind: "pending" },
    { completed_at: "invalid" },
    { currency: "invalid" },
    { order_id: "bad" },
  ])
    assert.throws(() => refundResultMessage({ ...source, ...patch }, "Store"));
});
