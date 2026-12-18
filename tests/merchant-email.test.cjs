// Pure/mock fixtures. Run pnpm test:merchant-email; no live services or mail credentials.
const test = require("node:test");
const assert = require("node:assert/strict");
const base = "../apps/backend/.medusa/server/src/lib/merchant-email/";
const {
  merchantEmailConfiguration,
  merchantEmail,
  merchantPassword,
  assertMerchantEmailBridge,
} = require(base + "configuration.js");
const { merchantMail, sendMerchantMail } = require(base + "delivery.js");
const { merchantNativeResetGuard } = require(base + "native-guard.js");
const { merchantSessionFence } = require(base + "session-fence.js");
const env = {
  MERCHANT_AUTH_EMAIL_ENABLED: "true",
  MERCHANT_AUTH_SECURITY_ENABLED: "true",
  BREVO_API_KEY: "unit-fake-not-live",
  REDIS_URL: "redis://unit-not-used:6379",
  MERCHANT_AUTH_BRIDGE_SECRET: "unit-bridge-".repeat(4),
  MERCHANT_DASHBOARD_ORIGIN: "https://dashboard.example.invalid",
  MERCHANT_EMAIL_FROM: "no-reply@example.invalid",
};
test("configuration fails closed and accepts only fixed HTTPS dashboard origins", () => {
  assert.throws(() => merchantEmailConfiguration({}));
  assert.equal(
    merchantEmailConfiguration(env).origin,
    env.MERCHANT_DASHBOARD_ORIGIN,
  );
  for (const patch of [
    { MERCHANT_DASHBOARD_ORIGIN: "http://localhost:3001" },
    { MERCHANT_DASHBOARD_ORIGIN: "https://example.invalid/path" },
    { MERCHANT_DASHBOARD_ORIGIN: "https://user:pass@example.invalid" },
    { MERCHANT_AUTH_BRIDGE_SECRET: "short" },
    { BREVO_API_KEY: "" },
    { MERCHANT_EMAIL_FROM: "a\r\nb@example.invalid" },
  ])
    assert.throws(() => merchantEmailConfiguration({ ...env, ...patch }));
});
test("email/password validation and fragment-based bilingual mail", () => {
  assert.equal(
    merchantEmail(" Staff@Example.invalid "),
    "staff@example.invalid",
  );
  for (const input of ["a\r\nb@example.invalid", "<a>@b.invalid", "not-email"])
    assert.throws(() => merchantEmail(input));
  assert.throws(() => merchantPassword("short"));
  assert.equal(merchantPassword("a".repeat(16)).length, 16);
  for (const kind of ["reset", "verify"])
    for (const locale of ["ar", "en", "tr"]) {
      const mail = merchantMail(
        kind,
        'unit-token&"<>',
        locale,
        env.MERCHANT_DASHBOARD_ORIGIN,
      );
      assert.ok(
        mail.textContent.includes(
          `/${locale}/${kind === "reset" ? "reset-password" : "verify-email"}#token=`,
        ),
      );
      if (locale === "tr") assert.match(mail.textContent, /15 dakika/);
      assert.ok(mail.htmlContent.includes(`lang="${locale}"`));
      assert.ok(!mail.textContent.includes("?token="));
      assert.ok(
        mail.htmlContent.includes(`dir="${locale === "ar" ? "rtl" : "ltr"}"`),
      );
      assert.ok(!mail.htmlContent.includes('unit-token&"<>'));
    }
});
test("Brevo transport uses a fixed HTTPS API and does not leak upstream errors", async () => {
  const prior = {};
  for (const [k, v] of Object.entries(env)) {
    prior[k] = process.env[k];
    process.env[k] = v;
  }
  try {
    assert.doesNotThrow(() =>
      assertMerchantEmailBridge(env.MERCHANT_AUTH_BRIDGE_SECRET),
    );
    assert.throws(() => assertMerchantEmailBridge("wrong"));
    let sends = 0;
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async (url, opts) => {
      sends++;
      assert.equal(url, "https://api.brevo.com/v3/smtp/email");
      assert.equal(opts.headers["api-key"], env.BREVO_API_KEY);
      assert.equal(opts.redirect, "error");
      const body = JSON.parse(opts.body);
      assert.equal(body.sender.email, env.MERCHANT_EMAIL_FROM);
      assert.ok(!("apiKey" in body));
      return new Response("{}", { status: 201 });
    };
    try {
      await sendMerchantMail(
        "staff@example.invalid",
        "reset",
        "test-token",
        "en",
      );
      assert.equal(sends, 1);
      globalThis.fetch = async () =>
        new Response("sensitive upstream body", { status: 401 });
      await assert.rejects(
        sendMerchantMail("staff@example.invalid", "verify", "test-token", "ar"),
        (e) => e.message === "Merchant email delivery unavailable",
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  } finally {
    for (const [k, v] of Object.entries(prior)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});
test("closed feature leaves native authentication middleware unchanged", async () => {
  const prior = process.env.MERCHANT_AUTH_SECURITY_ENABLED;
  process.env.MERCHANT_AUTH_SECURITY_ENABLED = "false";
  try {
    let next = 0;
    await merchantNativeResetGuard({}, {}, () => next++);
    await merchantSessionFence({}, {}, () => next++);
    assert.equal(next, 2);
  } finally {
    if (prior === undefined) delete process.env.MERCHANT_AUTH_SECURITY_ENABLED;
    else process.env.MERCHANT_AUTH_SECURITY_ENABLED = prior;
  }
});
test("enabled feature blocks native staff reset bypass", async () => {
  const prior = process.env.MERCHANT_AUTH_SECURITY_ENABLED;
  process.env.MERCHANT_AUTH_SECURITY_ENABLED = "true";
  try {
    const res = {
      setHeader() {},
      status(c) {
        this.code = c;
        return this;
      },
      json() {
        return this;
      },
    };
    await merchantNativeResetGuard({}, res, () => assert.fail("must block"));
    assert.equal(res.code, 404);
  } finally {
    if (prior === undefined) delete process.env.MERCHANT_AUTH_SECURITY_ENABLED;
    else process.env.MERCHANT_AUTH_SECURITY_ENABLED = prior;
  }
});

test("mail queue payload is authenticated, encrypted and bound to the deployment", () => {
  const { sealMerchantMail, openMerchantMail } = require(base + "queue.js");
  const prior = {};
  for (const [k, v] of Object.entries(env)) {
    prior[k] = process.env[k];
    process.env[k] = v;
  }
  try {
    const data = {
      email: "staff@example.invalid",
      kind: "reset",
      token: "private-test-token",
      locale: "tr",
      expires: Date.now() + 900000,
    };
    const envelope = sealMerchantMail(data);
    assert.ok(!JSON.stringify(envelope).includes(data.token));
    assert.ok(!JSON.stringify(envelope).includes(data.email));
    assert.deepEqual(openMerchantMail(envelope), data);
    assert.throws(() =>
      openMerchantMail(sealMerchantMail({ ...data, locale: "xx" })),
    );
    assert.notEqual(sealMerchantMail(data).iv, envelope.iv);
    assert.throws(() =>
      openMerchantMail({
        ...envelope,
        tag: Buffer.alloc(16).toString("base64url"),
      }),
    );
    process.env.MERCHANT_DASHBOARD_ORIGIN = "https://another.example.invalid";
    assert.throws(() => openMerchantMail(envelope));
  } finally {
    for (const [k, v] of Object.entries(prior)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});

test("staff session fence survives delivery disable and rejects stale sessions including Basic fallback", async () => {
  const priorSecurity = process.env.MERCHANT_AUTH_SECURITY_ENABLED;
  const priorEmail = process.env.MERCHANT_AUTH_EMAIL_ENABLED;
  process.env.MERCHANT_AUTH_SECURITY_ENABLED = "true";
  process.env.MERCHANT_AUTH_EMAIL_ENABLED = "false";
  try {
    const before = new Date();
    const db = () => ({
      where() {
        return this;
      },
      async first() {
        return { invalid_before: before };
      },
    });
    const scope = {
      resolve() {
        return db;
      },
    };
    const response = () => ({
      setHeader() {},
      status(c) {
        this.code = c;
        return this;
      },
      json() {
        return this;
      },
    });
    const claims = {
      actor_type: "user",
      actor_id: "user_test",
      auth_identity_id: "auth_test",
      iat: Math.floor(before.getTime() / 1000) - 60,
    };
    for (const headers of [{}, { authorization: "Basic invalid-test-value" }]) {
      const res = response();
      await merchantSessionFence(
        {
          originalUrl: "/admin/users/me",
          headers,
          session: { auth_context: claims },
          scope,
        },
        res,
        () => assert.fail("stale session admitted"),
      );
      assert.equal(res.code, 401);
    }
    let next = 0;
    await merchantSessionFence(
      {
        originalUrl: "/admin/users/me",
        headers: {},
        session: {
          auth_context: {
            ...claims,
            iat: Math.floor(before.getTime() / 1000) + 60,
          },
        },
        scope,
      },
      response(),
      () => next++,
    );
    assert.equal(next, 1);
  } finally {
    if (priorSecurity === undefined)
      delete process.env.MERCHANT_AUTH_SECURITY_ENABLED;
    else process.env.MERCHANT_AUTH_SECURITY_ENABLED = priorSecurity;
    if (priorEmail === undefined)
      delete process.env.MERCHANT_AUTH_EMAIL_ENABLED;
    else process.env.MERCHANT_AUTH_EMAIL_ENABLED = priorEmail;
  }
});
