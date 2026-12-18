const test = require("node:test"),
  assert = require("node:assert/strict");
const root = "../apps/backend/.medusa/server/src/";
const { refundExecutionCommand, refundReconciliationCommand } = require(
  root + "lib/order-operations/policy.js",
);
const { refundExecutionInstalled, reconcileOrderRefund } = require(
  root + "lib/order-operations/refund.js",
);
test("full refund command rejects amount/account/credential injection and ambiguous confirmation", () => {
  const b = {
    kind: "cancel",
    command_id: "a".repeat(32),
    revision: "b".repeat(64),
    confirmation: "confirm_full_refund_original_account",
    password: "synthetic",
    mfa_code: "",
  };
  assert.equal(refundExecutionCommand(b).kind, "cancel");
  for (const patch of [
    { amount: 1 },
    { account: "other" },
    { provider_id: "stripe" },
    { credential_version_id: "other" },
    { confirmation: "request_review_only_no_execution" },
    { kind: "fulfill" },
    { revision: "stale" },
    { mfa_code: "abc" },
  ])
    assert.throws(() => refundExecutionCommand({ ...b, ...patch }));
  assert.equal(
    refundReconciliationCommand({
      confirmation: "read_original_provider_only",
      password: "synthetic",
      mfa_code: "",
    }).password,
    "synthetic",
  );
  assert.throws(() =>
    refundReconciliationCommand({
      confirmation: "read_original_provider_only",
      password: "synthetic",
      mfa_code: "",
      retry: true,
    }),
  );
});
test("production cannot dispatch/reconcile refunds even when enabled", async () => {
  const old = { ...process.env };
  try {
    Object.assign(process.env, {
      MERCHANT_ORDER_REFUNDS_ENABLED: "true",
      MERCHANT_ORDER_OPERATIONS_ENABLED: "true",
      MERCHANT_TEST_CHECKOUT_ENABLED: "true",
      PAYMENT_CHECKOUT_STAGE: "production",
    });
    assert.throws(() => refundExecutionInstalled());
    await assert.rejects(
      () =>
        reconcileOrderRefund(
          {
            resolve() {
              throw Error("no provider may be accessed");
            },
          },
          "mrf_" + "a".repeat(64),
        ),
      /unavailable/,
    );
  } finally {
    for (const k of Object.keys(process.env))
      if (!(k in old)) delete process.env[k];
    Object.assign(process.env, old);
  }
});
test("refund/reconciliation HTTP endpoints fail closed and do not echo secrets", async () => {
  for (const path of [
    "api/admin/merchant-order-operations/[id]/refund/route.js",
    "api/admin/merchant-order-refunds/[id]/reconcile/route.js",
  ]) {
    const { POST } = require(root + path);
    const response = {
      code: 0,
      body: null,
      headers: {},
      setHeader(k, v) {
        this.headers[k] = v;
      },
      status(code) {
        this.code = code;
        return this;
      },
      json(value) {
        this.body = value;
        return this;
      },
    };
    await POST(
      {
        headers: {},
        params: { id: "order_synthetic" },
        body: { password: "do-not-log-this" },
        scope: {
          resolve() {
            throw Error("must not dispatch");
          },
        },
      },
      response,
    );
    assert.equal(response.code, 409);
    assert.equal(response.headers["Cache-Control"], "private, no-store");
    assert.equal(
      JSON.stringify(response.body).includes("do-not-log-this"),
      false,
    );
  }
});
test("merchant refund controls distinguish unknown from failed and use read-only reconciliation", () => {
  const fs = require("node:fs");
  const source = fs.readFileSync(
    "apps/dashboard/components/order-refund-controls.tsx",
    "utf8",
  );
  const ts = require("../apps/dashboard/node_modules/typescript");
  const translated = { exports: {} };
  new Function(
    "exports",
    ts.transpileModule(
      fs.readFileSync("packages/locale/src/merchant-messages.ts", "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText,
  )(translated.exports);
  const referenced = [...source.matchAll(/message\(locale, "([^"]+)"\)/g)].map(
    (match) => translated.exports.merchantMessages[match[1]],
  );
  const renderedContract =
    source +
    referenced.map((entry) => Object.values(entry).join("\n")).join("\n");
  for (const text of [
    "Current password",
    "MFA code",
    "unknown_do_not_resubmit",
    "do not resubmit",
    "read_original_provider_only",
    "confirm_full_refund_original_account",
    "لا تُعد الإرسال",
    "iyzico",
    "Crypto automatic refunds remain unsupported",
  ])
    assert.ok(renderedContract.includes(text), text);
  assert.ok(source.includes("/reconcile"));
  const worker = fs.readFileSync(
    "apps/backend/src/jobs/merchant-order-refunds-reconcile.ts",
    "utf8",
  );
  assert.ok(worker.includes("reconcileOrderRefund"));
  assert.equal(worker.includes("executeOrderRefund"), false);
});
test("direct native fulfillment mutations are coordinated with refund barriers", () => {
  const { adminCheckoutWriteTarget } = require(
    root + "lib/checkout-admin-write.js",
  );
  assert.deepEqual(
    adminCheckoutWriteTarget("/admin/fulfillments/ful_synthetic/cancel"),
    { kind: "fulfillment", id: "ful_synthetic" },
  );
  assert.throws(() =>
    adminCheckoutWriteTarget("/admin/fulfillments/other/cancel"),
  );
});
test("merchant lifecycle signs the full Medusa-merged projection, including sparse/undefined provider results", async () => {
  const { MerchantMoyasarProvider } = require(
    root + "modules/merchant-payments/service.js",
  );
  const { createHmac } = require("node:crypto");
  const wrapper = Object.create(MerchantMoyasarProvider.prototype);
  const binding = {
    bindingSecret: "synthetic-binding-secret-for-unit-only",
    pin: {
      session_id: "payses_synthetic",
      gateway: "moyasar",
      credential_version_id: "synthetic_version",
      amount_minor: "2200",
      currency: "sar",
    },
  };
  const prior = {
    payment_id: "synthetic_payment",
    status: "authorized",
    retained: "verified-old-field",
  };
  wrapper.bound = async () => ({
    binding,
    signedPrior: prior,
    data: prior,
    provider: {
      capturePayment: async () => ({ data: { status: undefined } }),
      getPaymentStatus: async () => ({ status: "captured" }),
    },
  });
  const output = await wrapper.capturePayment({ data: {} });
  const persisted = JSON.parse(JSON.stringify({ ...prior, ...output.data }));
  assert.equal(persisted.retained, prior.retained);
  assert.equal(persisted.status, "authorized");
  const { merchant_signature, merchant_session_id, ...signed } = persisted;
  function canonical(v) {
    if (Array.isArray(v)) return "[" + v.map(canonical).join(",") + "]";
    if (v && typeof v === "object")
      return (
        "{" +
        Object.keys(v)
          .sort()
          .map((k) => JSON.stringify(k) + ":" + canonical(v[k]))
          .join(",") +
        "}"
      );
    return JSON.stringify(v);
  }
  const expected = createHmac("sha256", binding.bindingSecret)
    .update(
      canonical([
        binding.pin.session_id,
        binding.pin.gateway,
        binding.pin.credential_version_id,
        binding.pin.amount_minor,
        binding.pin.currency,
        signed,
      ]),
    )
    .digest("hex");
  assert.equal(merchant_session_id, binding.pin.session_id);
  assert.equal(merchant_signature, expected);
  const status = await wrapper.getPaymentStatus({ data: {} });
  assert.equal(status.status, "captured");
  assert.equal(status.data.merchant_signature, expected);
});
test("merchant update output never retains unsigned shopper initialization projections", async () => {
  const { MerchantIyzicoProvider } = require(
    root + "modules/merchant-payments/service.js",
  );
  const wrapper = Object.create(MerchantIyzicoProvider.prototype);
  const binding = {
    bindingSecret: "synthetic-binding-secret-for-unit-only",
    pin: {
      session_id: "payses_synthetic",
      gateway: "iyzico",
      credential_version_id: "synthetic_version",
      amount_minor: "2200",
      currency: "try",
    },
  };
  wrapper.bound = async () => ({
    binding,
    signedPrior: { stage: "awaiting_details" },
    data: {
      stage: "awaiting_details",
      iyzico_checkout: {
        buyer: { identityNumber: "synthetic-sensitive-do-not-persist" },
      },
      iyzico_projection_signature: "synthetic-projection",
    },
    provider: { updatePayment: async () => ({ data: { stage: "ready" } }) },
  });
  const result = await wrapper.updatePayment({
    amount: 22,
    currency_code: "try",
    data: {},
  });
  assert.equal(result.data.stage, "ready");
  assert.equal(JSON.stringify(result).includes("synthetic-sensitive"), false);
  assert.equal("iyzico_checkout" in result.data, false);
  assert.equal("iyzico_projection_signature" in result.data, false);
});
