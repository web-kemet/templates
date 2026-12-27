// Actual provision/account/branding/HTTP on disposable independent databases only.
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const { readFile, writeFile, rm } = require("node:fs/promises");
const { randomBytes } = require("node:crypto");
const {
  Modules,
  ContainerRegistrationKeys,
} = require("@medusajs/framework/utils");
exports.default = async ({ container }) => {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  assert.equal(process.cwd(), process.env.CHECKOUT_NATIVE_PROBE_DIR);
  const brand = process.env.INDEPENDENT_BRAND;
  assert.ok(["cedar", "linen"].includes(brand));
  const verifyOnly = process.env.INDEPENDENT_VERIFY_ONLY === "true";
  const base = process.env.CHECKOUT_MERCHANT_MODULE_ROOT;
  const lib = (p) => require(resolve(base, p));
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const privatePath = resolve(process.cwd(), `${brand}-private.json`);
  let own;
  if (!verifyOnly) {
    Object.assign(process.env, {
      PROVISION_CONFIRM: "empty-installation",
      PROVISION_STORE_NAME:
        brand === "cedar" ? "Cedar Atelier" : "Linen Studio",
      PROVISION_CURRENCY: brand === "cedar" ? "usd" : "try",
    });
    await lib("scripts/provision-installation.js").default({ container });
    for (const table of ["product", "order", "customer", "user", "region"])
      assert.equal(Number((await db(table).count("* as n").first()).n), 0);
    const store = await db("store").first();
    assert.equal(store.name, process.env.PROVISION_STORE_NAME);
    assert.equal(
      Number((await db("stock_location").count("* as n").first()).n),
      1,
    );
    await assert.rejects(
      lib("scripts/provision-installation.js").default({ container }),
      /Refusing non-empty/,
    );
    const credentialPath = resolve(
      process.cwd(),
      brand + "-first-merchant.json",
    );
    own = {
      email: "owner@example.test",
      password: randomBytes(24).toString("hex"),
    };
    await writeFile(credentialPath, JSON.stringify(own), { mode: 0o600 });
    Object.assign(process.env, {
      FIRST_MERCHANT_CONFIRM: "offline-first-account",
      FIRST_MERCHANT_CREDENTIAL_FILE: credentialPath,
    });
    try {
      await lib("scripts/create-first-merchant.js").default({ container });
      await assert.rejects(
        lib("scripts/create-first-merchant.js").default({ container }),
        /setup is closed/,
      );
    } finally {
      await rm(credentialPath, { force: true });
    }
    const keys = await container
      .resolve(Modules.API_KEY)
      .listApiKeys({}, { take: 2 });
    assert.equal(keys.length, 1);
    own.key = keys[0].token;
    own.storeId = store.id;
    own.name = store.name;
    const product = await container.resolve(Modules.PRODUCT).createProducts({
      title: own.name + " private draft",
      handle: brand + "-draft",
      status: "draft",
    });
    own.productId = product.id;
    own.customerPassword = randomBytes(24).toString("hex");
    const registered = await container
      .resolve(Modules.AUTH)
      .register("emailpass", {
        body: {
          email: "customer@example.test",
          password: own.customerPassword,
        },
      });
    assert.ok(registered.authIdentity?.id);
    const registration = await lib(
      "lib/customer-registration.js",
    ).completeCustomerRegistration(container, registered.authIdentity.id, {
      first_name: brand,
      last_name: "Customer",
    });
    own.customerId = registration.customer_id;
    const order = await container.resolve(Modules.ORDER).createOrders({
      currency_code: process.env.PROVISION_CURRENCY,
      customer_id: own.customerId,
      email: "customer@example.test",
      items: [{ title: "Private order", quantity: 1, unit_price: 7 }],
      metadata: { private_notes: "NEVER_EXPOSE_ORDER_SENTINEL" },
    });
    own.orderId = order.id;
  } else own = JSON.parse(await readFile(privatePath, "utf8"));
  const nativeRequire = createRequire(
    require.resolve("@medusajs/medusa/package.json"),
  );
  const app = nativeRequire("express")();
  app.use((req, _res, next) => {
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
  const server = await new Promise((ok) => {
    const s = app.listen(0, "127.0.0.1", () => ok(s));
  });
  const origin = "http://127.0.0.1:" + server.address().port;
  const call = async (path, { token, key, body, method } = {}) => {
    const r = await fetch(origin + path, {
      method: method || (body ? "POST" : "GET"),
      redirect: "error",
      headers: {
        ...(token ? { authorization: "Bearer " + token } : {}),
        ...(key ? { "x-publishable-api-key": key } : {}),
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000),
    });
    let data;
    try {
      data = await r.json();
    } catch {
      data = {};
    }
    return { status: r.status, data, headers: r.headers };
  };
  try {
    const login = await call("/auth/user/emailpass", {
      body: { email: own.email, password: own.password },
    });
    assert.equal(login.status, 200);
    assert.equal(login.headers.get("cache-control"), "private, no-store");
    assert.equal(login.headers.get("x-content-type-options"), "nosniff");
    assert.equal(typeof login.data.token, "string");
    own.token = login.data.token;
    const merchant = await call("/admin/users/me", { token: own.token });
    assert.equal(merchant.status, 200);
    assert.equal(merchant.headers.get("cache-control"), "private, no-store");
    assert.equal(merchant.headers.get("referrer-policy"), "no-referrer");
    own.userId = merchant.data.user.id;
    const anonymous = await call("/admin/users/me");
    assert.equal(anonymous.status, 401);
    // Medusa's built-in admin authentication precedes custom route middleware.
    // The shipped edge policies cover its early generic 401; this direct native
    // fixture must not claim to verify an edge proxy it has not started.
    assert.equal(anonymous.data.user, undefined);
    assert.equal(
      (
        await call("/auth/user/emailpass/register", {
          body: { email: "extra@example.test", password: own.password },
        })
      ).status,
      404,
    );
    const usersBefore = Number((await db("user").count("* as n").first()).n);
    const invitesBefore = Number(
      (await db("invite").count("* as n").first()).n,
    );
    for (const [path, options] of [
      ["/admin/invites", {}],
      ["/admin/invites", { body: { email: "staff@example.test" } }],
      [
        "/admin/invites/accept",
        {
          body: {
            token: "not-an-invite",
            first_name: "Staff",
            last_name: "User",
          },
        },
      ],
      ["/admin/invites/invite_unknown/resend", { body: {} }],
      [
        "/admin/users/" + own.userId,
        { body: { email: "replacement@example.test" } },
      ],
      ["/admin/users/" + own.userId, { method: "DELETE" }],
    ]) {
      const denied = await call(path, { token: own.token, ...options });
      assert.equal(denied.status, 404);
      assert.equal(denied.headers.get("cache-control"), "private, no-store");
    }
    assert.equal(
      Number((await db("user").count("* as n").first()).n),
      usersBefore,
    );
    assert.equal(
      Number((await db("invite").count("* as n").first()).n),
      invitesBefore,
    );
    assert.equal(
      (await call("/admin/users/me", { token: own.token })).data.user.email,
      own.email,
    );
    console.log(
      `PASS ${brand}: native invites and merchant replacement/deletion closed; existing merchant login unchanged`,
    );
    Object.assign(process.env, {
      EMAIL_PROVIDER_SETTINGS_ENABLED: "true",
      GATEWAY_SETTINGS_OWNER_IDS: merchant.data.user.id,
      PAYMENT_INSTALLATION_ID: `email-${brand}`,
      PAYMENT_CREDENTIAL_ACTIVE_KEY_ID: "email-k1",
      PAYMENT_CREDENTIAL_KEYS: JSON.stringify({
        "email-k1": randomBytes(32).toString("base64"),
      }),
      MERCHANT_DASHBOARD_ORIGIN: "https://dashboard.example.test",
    });
    assert.notEqual((await call("/admin/customer-email-settings")).status, 200);
    process.env.GATEWAY_SETTINGS_DRAFT_ENABLED = "true";
    process.env.GATEWAY_SETTINGS_PROVIDER_PROBE_ENABLED = "false";
    assert.notEqual(
      (await call("/admin/payment-gateways/stripe/check?environment=live"))
        .status,
      200,
    );
    const accountCheck = await call(
      "/admin/payment-gateways/stripe/check?environment=live",
      { token: own.token },
    );
    assert.equal(accountCheck.status, 200);
    assert.equal(accountCheck.data.activation_allowed, false);
    assert.equal(accountCheck.data.available, false);
    assert.equal(
      accountCheck.headers.get("cache-control"),
      "private, no-store",
    );
    assert.equal(
      (
        await call("/admin/payment-gateways/stripe/check", {
          token: own.token,
          body: {
            environment: "live",
            draft_revision: 1,
            password: own.password,
            mfa_code: "",
            confirmation: "check_account_read_only",
          },
        })
      ).status,
      409,
    );
    const emailSettings = await call("/admin/customer-email-settings", {
      token: own.token,
    });
    assert.equal(emailSettings.status, 200);
    assert.equal(
      emailSettings.headers.get("cache-control"),
      "private, no-store",
    );
    if (!verifyOnly) {
      assert.equal(emailSettings.data.state, "unconfigured");
      const command = {
        operation: "save",
        revision: 0,
        provider: "brevo",
        sender: "sender@example.test",
        api_key: "synthetic-native-email-api-key",
        password: "wrong-password",
        confirm: true,
      };
      assert.equal(
        (
          await call("/admin/customer-email-settings", {
            token: own.token,
            body: command,
          })
        ).status,
        409,
      );
      assert.equal(
        Number(
          (await db("customer_email_connection_event").count("* as n").first())
            .n,
        ),
        0,
      );
      await db("merchant_email_limit")
        .where("id", "like", "email-settings:%")
        .update({ last_at: new Date(Date.now() - 3000) });
      const saved = await call("/admin/customer-email-settings", {
        token: own.token,
        body: { ...command, password: own.password },
      });
      assert.equal(saved.status, 200);
      assert.equal(saved.data.state, "configured");
      assert.equal(saved.data.revision, 1);
      assert.ok(!JSON.stringify(saved.data).includes(command.api_key));
      assert.ok(
        !JSON.stringify(await db("customer_email_connection").first()).includes(
          command.api_key,
        ),
      );
      await db("merchant_email_limit")
        .where("id", "like", "email-settings:%")
        .update({ last_at: new Date(Date.now() - 3000) });
      assert.equal(
        (
          await call("/admin/customer-email-settings", {
            token: own.token,
            body: {
              operation: "disable",
              revision: 1,
              password: own.password,
              confirm: true,
            },
          })
        ).status,
        200,
      );
      assert.equal(
        (await db("customer_email_connection").first()).credential,
        null,
      );
    } else assert.equal(emailSettings.data.state, "disabled");
    console.log(
      `PASS ${brand}: real native email-settings HTTP authentication, password step-up, private projection, sealed save and disable; no provider calls`,
    );
    const current = await call("/admin/brand-settings", { token: own.token });
    assert.equal(current.status, 200);
    if (!verifyOnly) {
      const updated = await call("/admin/brand-settings", {
        token: own.token,
        body: {
          ...current.data.settings,
          _revision: current.data.revision,
          name_en: own.name,
          name_ar: own.name,
          mint: brand === "cedar" ? "#245F42" : "#615C92",
        },
      });
      assert.equal(updated.status, 200);
      await writeFile(privatePath, JSON.stringify(own), { mode: 0o600 });
    }
    const published = await call("/store/brand-settings", { key: own.key });
    assert.equal(published.status, 200);
    assert.equal(published.data.settings.name_en, own.name);
    const products = await call("/admin/products", { token: own.token });
    assert.equal(products.status, 200);
    assert.deepEqual(
      products.data.products.map((p) => p.id),
      [own.productId],
    );
    const customerLogin = await call("/auth/customer/emailpass", {
      body: { email: "customer@example.test", password: own.customerPassword },
    });
    assert.equal(customerLogin.status, 200);
    await container.resolve(Modules.CUSTOMER).updateCustomers(own.customerId, {
      metadata: { operator_note: "PRIVATE_CUSTOMER_SENTINEL" },
    });
    const customerCall = (path, options = {}) =>
      call(path, { key: own.key, token: customerLogin.data.token, ...options });
    for (const suffix of ["", "?fields=+metadata,+orders"]) {
      const profile = await customerCall("/store/customers/me" + suffix);
      assert.equal(profile.status, 200);
      assert.equal(profile.data.customer.id, own.customerId);
      assert.equal("metadata" in profile.data.customer, false);
      assert.equal("orders" in profile.data.customer, false);
      assert.equal(
        JSON.stringify(profile.data).includes("PRIVATE_CUSTOMER_SENTINEL"),
        false,
      );
    }
    assert.equal(
      (
        await customerCall("/store/customers", {
          body: { email: "wrong@example.test", first_name: "Wrong" },
        })
      ).status,
      404,
    );
    assert.equal(
      (
        await customerCall("/STORE/CUSTOMERS/", {
          body: { email: "wrong@example.test", first_name: "Wrong" },
        })
      ).status,
      404,
    );
    for (const body of [
      { email: "wrong@example.test" },
      { metadata: { operator_note: "overwrite" } },
    ])
      assert.equal(
        (await customerCall("/store/customers/me", { body })).status,
        400,
      );
    const savedProfile = await customerCall("/store/customers/me", {
      body: {
        first_name: brand,
        last_name: "Customer",
        phone: "+905550000000",
      },
    });
    assert.equal(savedProfile.status, 200);
    assert.equal(savedProfile.data.customer.first_name, brand);
    assert.equal("metadata" in savedProfile.data.customer, false);
    const persisted = await container
      .resolve(Modules.CUSTOMER)
      .retrieveCustomer(own.customerId);
    assert.equal(persisted.email, "customer@example.test");
    assert.equal(persisted.metadata.operator_note, "PRIVATE_CUSTOMER_SENTINEL");
    const address = await container
      .resolve(Modules.CUSTOMER)
      .createCustomerAddresses({
        customer_id: own.customerId,
        first_name: brand,
        last_name: "Customer",
        address_1: "Test street 1",
        city: "Istanbul",
        country_code: "tr",
        metadata: { operator_note: "PRIVATE_ADDRESS_SENTINEL" },
      });
    for (const path of [
      "/store/customers/me",
      "/store/customers/me/addresses",
      "/store/customers/me/addresses/" + address.id,
    ]) {
      const result = await customerCall(path);
      assert.equal(result.status, 200);
      assert.equal(
        JSON.stringify(result.data).includes("PRIVATE_ADDRESS_SENTINEL"),
        false,
      );
      assert.equal(
        JSON.stringify(result.data).includes("PRIVATE_CUSTOMER_SENTINEL"),
        false,
      );
    }
    const addressPath = "/store/customers/me/addresses/" + address.id;
    assert.equal(
      (
        await customerCall(addressPath, {
          body: { metadata: { operator_note: "overwrite" } },
        })
      ).status,
      400,
    );
    const updatedAddress = await customerCall(addressPath, {
      body: { city: "Ankara" },
    });
    assert.equal(updatedAddress.status, 200);
    assert.equal(
      JSON.stringify(updatedAddress.data).includes("PRIVATE_CUSTOMER_SENTINEL"),
      false,
    );
    assert.equal(
      JSON.stringify(updatedAddress.data).includes("PRIVATE_ADDRESS_SENTINEL"),
      false,
    );
    const deletedAddress = await customerCall(addressPath, {
      method: "DELETE",
    });
    assert.equal(deletedAddress.status, 200);
    assert.equal(deletedAddress.data.deleted, true);
    assert.equal(
      JSON.stringify(deletedAddress.data).includes("PRIVATE_CUSTOMER_SENTINEL"),
      false,
    );
    console.log(
      `PASS ${brand}: customer/profile/address projections and native mutation responses private; metadata/email writes refused; supported edits persist`,
    );
    for (const token of [undefined, own.token, customerLogin.data.token]) {
      const raw = await call("/store/orders/" + own.orderId, {
        key: own.key,
        token,
      });
      assert.equal(raw.status, 404);
      assert.equal(
        JSON.stringify(raw.data).includes("NEVER_EXPOSE_ORDER_SENTINEL"),
        false,
      );
    }
    const history = await call("/store/customer-orders/" + own.orderId, {
      key: own.key,
      token: customerLogin.data.token,
    });
    assert.equal(history.status, 200);
    assert.equal(history.data.order.id, own.orderId);
    assert.equal(
      JSON.stringify(history.data).includes("NEVER_EXPOSE_ORDER_SENTINEL"),
      false,
    );
    const list = await call("/store/orders", {
      key: own.key,
      token: customerLogin.data.token,
    });
    assert.equal(list.status, 200);
    assert.deepEqual(
      list.data.orders.map((order) => order.id),
      [own.orderId],
    );
    assert.equal(
      JSON.stringify(list.data).includes("NEVER_EXPOSE_ORDER_SENTINEL"),
      false,
    );
    const expanded = await call("/store/orders?fields=+metadata,+customer_id", {
      key: own.key,
      token: customerLogin.data.token,
    });
    assert.equal(expanded.status, 200);
    assert.equal(
      JSON.stringify(expanded.data).includes("NEVER_EXPOSE_ORDER_SENTINEL"),
      false,
    );
    assert.equal("metadata" in expanded.data.orders[0], false);
    assert.equal("customer_id" in expanded.data.orders[0], false);
    console.log(
      `PASS ${brand}: raw known-ID native retrieval closed for guest/customer/merchant; owned redacted detail and native customer list remain usable`,
    );
    const otherPath = resolve(
      process.cwd(),
      `${brand === "cedar" ? "linen" : "cedar"}-private.json`,
    );
    let other;
    try {
      other = JSON.parse(await readFile(otherPath, "utf8"));
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
    if (other) {
      assert.notEqual(own.key, other.key);
      assert.notEqual(own.storeId, other.storeId);
      assert.notEqual(own.userId, other.userId);
      assert.notEqual(own.productId, other.productId);
      assert.equal(
        (await call("/admin/products", { token: other.token })).status,
        401,
      );
      assert.notEqual(
        (await call("/store/brand-settings", { key: other.key })).status,
        200,
      );
      assert.equal(
        (
          await call("/auth/user/emailpass", {
            body: { email: other.email, password: other.password },
          })
        ).status,
        401,
      );
      assert.equal(
        await db("product").where({ id: other.productId }).first(),
        undefined,
      );
      console.log(
        `PASS ${brand}: foreign merchant JWT, Store key and same-email foreign password refused; no foreign catalog rows`,
      );
    }
    assert.equal(Number((await db("user").count("* as n").first()).n), 1);
    assert.equal(Number((await db("api_key").count("* as n").first()).n), 1);
    console.log(
      `PASS ${brand}: real empty provisioning, private-file first merchant, repeat refusal, native HTTP login and distinct persisted branding/catalog`,
    );
  } finally {
    server.closeAllConnections();
    await new Promise((ok) => server.close(ok));
    await shutdown();
  }
};
