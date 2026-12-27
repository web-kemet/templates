const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const {
  Modules,
  ContainerRegistrationKeys,
} = require("@medusajs/framework/utils");
exports.default = async ({ container }) => {
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  assert.equal(process.cwd(), process.env.CHECKOUT_NATIVE_PROBE_DIR);
  const fiscal = container.resolve("zatca");
  const orders = container.resolve(Modules.ORDER);
  const order = await orders.createOrders({
    currency_code: "sar",
    items: [{ title: "Synthetic unpaid fixture", quantity: 2, unit_price: 50 }],
  });
  const command = {
    namespace: "native_fixture",
    key: randomBytes(16).toString("hex"),
    order_id: order.id,
    kind: "invoice",
    snapshot: {
      schema: 1,
      purpose: "sandbox_preparation_not_issued",
      currency: "sar",
      supplier: {
        name: "Synthetic Seller",
        address: "Synthetic address",
        vat_number: "300000000000003",
      },
      lines: [
        {
          id: order.items[0].id,
          quantity: 2,
          net_minor: "10000",
          tax_minor: "0",
        },
      ],
      net_minor: "10000",
      tax_minor: "0",
      gross_minor: "10000",
    },
  };
  const reserved = await fiscal.reserveSandboxSnapshot(command);
  assert.equal(reserved.number, 1);
  const persisted = await fiscal.retrieveInvoice(reserved.id);
  assert.equal(persisted.sandbox_number, 1);
  assert.equal(persisted.sandbox_digest, reserved.digest);
  assert.equal(persisted.status, "draft");
  assert.equal(persisted.environment, "sandbox");
  assert.deepEqual(persisted.snapshot, command.snapshot);
  assert.equal((await fiscal.reserveSandboxSnapshot(command)).created, false);
  await assert.rejects(
    fiscal.updateInvoices({ id: reserved.id, status: "accepted" }),
    /immutable/,
  );
  assert.equal((await fiscal.retrieveInvoice(reserved.id)).status, "draft");
  assert.equal((await orders.retrieveOrder(order.id)).status, order.status);
  const { saudiUnsignedSnapshot } = require(
    process.env.CHECKOUT_MERCHANT_MODULE_ROOT +
      "/lib/fiscal/saudi-snapshot-preparation.js",
  );
  const structuredDoc = {
    id: "PREPARATION",
    uuid: "4f45abc0-dc9e-4b65-b229-caa94e883f8c",
    kind: "invoice",
    invoice_type: "simplified",
    issued_at: "2026-12-09T12:00:00Z",
    delivery_date: "2026-12-09",
    invoice_counter: "1",
    previous_invoice_hash: Buffer.alloc(32, 1).toString("base64"),
    seller: {
      name: "Synthetic Seller",
      vat_number: "300000000000003",
      commercial_registration: "1234567890",
      address: {
        street: "Street",
        building: "1234",
        district: "District",
        city: "Riyadh",
        postal_code: "12345",
        country: "SA",
      },
    },
    payment_means: "10",
    lines: [
      {
        id: order.items[0].id,
        description: "Synthetic item",
        quantity: 2,
        unit_net_minor: "5000",
        net_minor: "10000",
        tax_minor: "1500",
      },
    ],
    net_minor: "10000",
    tax_minor: "1500",
    gross_minor: "11500",
    prepaid_minor: "0",
  };
  const structuredReserved = await fiscal.reserveSandboxSnapshot({
    namespace: "native_structured",
    key: randomBytes(16).toString("hex"),
    order_id: order.id,
    kind: "invoice",
    snapshot: saudiUnsignedSnapshot(structuredDoc),
  });
  structuredDoc.id = structuredReserved.id;
  const preview = await fiscal.prepareSaudiSandboxDocument(
    "native_structured",
    structuredReserved.id,
    structuredDoc,
  );
  assert.equal(preview.submission_ready, false);
  assert.equal(preview.binding.snapshot_digest, structuredReserved.digest);
  assert.equal(preview.binding.order_id, order.id);
  assert.equal(
    (await fiscal.retrieveInvoice(structuredReserved.id)).status,
    "draft",
  );
  await assert.rejects(
    fiscal.prepareSaudiSandboxDocument(
      "wrong_namespace",
      structuredReserved.id,
      structuredDoc,
    ),
  );
  const changed = structuredClone(structuredDoc);
  changed.seller.address.city = "Other city";
  await assert.rejects(
    fiscal.prepareSaudiSandboxDocument(
      "native_structured",
      structuredReserved.id,
      changed,
    ),
    /differs/,
  );
  assert.equal((await orders.retrieveOrder(order.id)).status, order.status);
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
  const {
    reserveZatcaSimulationSubmission,
    dispatchZatcaSimulationSubmission,
  } = require(
    process.env.CHECKOUT_MERCHANT_MODULE_ROOT +
      "/lib/fiscal/zatca-simulation-outbox.js",
  );
  const staged = await reserveZatcaSimulationSubmission(db, {
    namespace: "native_fixture",
    key: randomBytes(16).toString("hex"),
    document_id: reserved.id,
    credential_version: "simulation_fixture_version",
    submission: {
      operation: "compliance",
      uuid: "4f45abc0-dc9e-4b65-b229-caa94e883f8c",
      invoice_hash: Buffer.alloc(32, 1).toString("base64"),
      invoice: Buffer.from(
        "<Invoice>opaque synthetic fixture, not signed</Invoice>",
      ).toString("base64"),
    },
  });
  assert.equal(staged.state, "prepared");
  let calls = 0;
  const completed = await dispatchZatcaSimulationSubmission(
    db,
    "native_fixture",
    staged.id,
    async (version) => {
      assert.equal(version, "simulation_fixture_version");
      return {
        binary_security_token: Buffer.from(
          "synthetic-not-a-certificate",
        ).toString("base64"),
        secret: "synthetic-private-secret",
      };
    },
    async () => {
      calls++;
      return new Response(
        JSON.stringify({
          validationResults: {
            status: "PASS",
            warningMessages: [],
            errorMessages: [],
          },
        }),
        { headers: { "content-type": "application/json" } },
      );
    },
  );
  assert.equal(completed.state, "validation_passed");
  await dispatchZatcaSimulationSubmission(
    db,
    "native_fixture",
    staged.id,
    async () => {
      assert.fail("must not resolve twice");
    },
    async () => {
      assert.fail("must not dispatch twice");
    },
  );
  assert.equal(calls, 1);
  assert.equal((await fiscal.retrieveInvoice(reserved.id)).status, "draft");
  const savedVaultEnv = Object.fromEntries(
    [
      "PAYMENT_INSTALLATION_ID",
      "PAYMENT_CREDENTIAL_ACTIVE_KEY_ID",
      "PAYMENT_CREDENTIAL_KEYS",
    ].map((name) => [name, process.env[name]]),
  );
  try {
    process.env.PAYMENT_INSTALLATION_ID = "native_fiscal_identity";
    process.env.PAYMENT_CREDENTIAL_ACTIVE_KEY_ID = "native_identity_key";
    process.env.PAYMENT_CREDENTIAL_KEYS = JSON.stringify({
      native_identity_key: randomBytes(32).toString("base64"),
    });
    const identityCommand = {
      installation: "native_fiscal_identity",
      key: randomBytes(16).toString("hex"),
      identity: {
        common_name: "Synthetic Native EGS",
        organization: "Synthetic Seller",
        organizational_unit: "Branch",
        serial_number: "1-Bubbles|2-1.0|3-native-synthetic",
        vat_number: "300000000000003",
        invoice_type: "1100",
        registered_address: "Synthetic Riyadh",
        business_category: "Retail",
      },
    };
    const savedIdentity =
      await fiscal.reserveSimulationIdentity(identityCommand);
    assert.equal(savedIdentity.identity_state, "prepared");
    assert.equal(
      (
        await fiscal.readSimulationEnrollment(
          identityCommand.installation,
          savedIdentity.version,
        )
      ).state,
      "not_started",
    );
    await assert.rejects(
      fiscal.enrollSimulationIdentity({
        installation: identityCommand.installation,
        version: savedIdentity.version,
        otp: "invalid",
      }),
      /Invalid/,
    );

    assert.equal(
      (await fiscal.reserveSimulationIdentity(identityCommand)).created,
      false,
    );
    assert.equal(
      (
        await fiscal.readSimulationIdentity(
          identityCommand.installation,
          savedIdentity.version,
        )
      ).public_key_spki,
      savedIdentity.public_key_spki,
    );
    assert.doesNotMatch(
      JSON.stringify(savedIdentity),
      /PRIVATE KEY|sealed_private_key/,
    );
    await assert.rejects(
      fiscal.readSignedSimulationArtifact(
        identityCommand.installation,
        "zsa_" + "0".repeat(32),
      ),
      /unavailable/,
    );
    await assert.rejects(
      fiscal.reserveSignedSimulationArtifact({
        namespace: identityCommand.installation,
        key: randomBytes(16).toString("hex"),
        document_id: structuredReserved.id,
        credential_version: savedIdentity.version,
        document: structuredDoc,
        signing_time: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
      }),
      /server assigned/,
    );
    await assert.rejects(
      fiscal.prepareSignedSimulationDocument({
        namespace: identityCommand.installation,
        document_id: structuredReserved.id,
        credential_version: savedIdentity.version,
        document: structuredDoc,
        signing_time: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
      }),
      /enrollment evidence unavailable/,
    );
    assert.equal(
      (
        await fiscal.retireSimulationIdentity(
          identityCommand.installation,
          savedIdentity.version,
        )
      ).retired,
      true,
    );
    await assert.rejects(
      fiscal.readSimulationIdentity(
        identityCommand.installation,
        savedIdentity.version,
      ),
      /retired/,
    );
    const {
      fiscalOnboardingCommand,
      readMerchantFiscalOnboarding,
      executeMerchantFiscalOnboarding,
    } = require(
      process.env.CHECKOUT_MERCHANT_MODULE_ROOT +
        "/lib/fiscal/merchant-onboarding.js",
    );
    const setupEnv = {
      ...process.env,
      SAUDI_FISCAL_SETTINGS_ENABLED: "true",
      SAUDI_FISCAL_SIMULATION_ENROLLMENT_ENABLED: "true",
    };
    const runSetup = (
      command,
      fetcher = async () => assert.fail("No provider request allowed"),
      env = setupEnv,
    ) =>
      executeMerchantFiscalOnboarding(
        container,
        "user_syntheticOwner",
        fiscalOnboardingCommand(command),
        env,
        fetcher,
      );
    const auth = { password: "synthetic-owner-password", mfa_code: "" };
    const prepare = {
      ...auth,
      operation: "prepare",
      key: randomBytes(16).toString("hex"),
      identity: {
        ...identityCommand.identity,
        common_name: "Merchant setup device",
      },
      confirmation: "prepare_simulation_identity",
    };
    const prepared = await Promise.all([runSetup(prepare), runSetup(prepare)]);
    let setup = prepared[1];
    const savedDevice = setup.identities.find(
      (i) => i.identity.common_name === "Merchant setup device",
    );
    assert.ok(savedDevice);
    assert.equal(savedDevice.state, "not_started");
    assert.equal(
      setup.identities.filter(
        (i) => i.identity.common_name === "Merchant setup device",
      ).length,
      1,
    );
    assert.equal(
      Number(
        (
          await db("zatca_merchant_setup_event")
            .where({ version: savedDevice.version, operation: "prepare" })
            .count("* as n")
            .first()
        ).n,
      ),
      1,
    );
    await assert.rejects(
      runSetup({
        ...prepare,
        identity: { ...prepare.identity, organization: "Changed" },
      }),
      /changed/,
    );
    assert.equal(
      (
        await db("zatca_simulation_identity")
          .where({ version: savedDevice.version })
          .first()
      ).sealed_private_key.schema,
      1,
    );
    assert.ok(
      !/sealed_|private_key|csr_pem|synthetic-owner-password/.test(
        JSON.stringify(setup),
      ),
    );
    const enroll = {
      ...auth,
      operation: "enroll",
      version: savedDevice.version,
      otp: "123456",
      confirmation: "enroll_simulation_only",
    };
    await assert.rejects(
      runSetup(enroll, undefined, {
        ...setupEnv,
        SAUDI_FISCAL_SIMULATION_ENROLLMENT_ENABLED: "false",
      }),
      /disabled/,
    );
    assert.equal(
      await db("zatca_simulation_enrollment")
        .where({ version: savedDevice.version })
        .first(),
      undefined,
    );
    let setupCalls = 0;
    const rejectEnrollment = async (url, options) => {
      setupCalls++;
      assert.equal(
        url,
        "https://gw-fatoora.zatca.gov.sa/e-invoicing/simulation/compliance",
      );
      assert.equal(options.headers.OTP, "123456");
      assert.equal(options.redirect, "error");
      return new Response("", { status: 400 });
    };
    const enrollmentOutcomes = await Promise.allSettled([
      runSetup(enroll, rejectEnrollment),
      runSetup(enroll, rejectEnrollment),
    ]);
    assert.ok(enrollmentOutcomes.some((r) => r.status === "fulfilled"));
    assert.equal(setupCalls, 1);
    await assert.rejects(runSetup(enroll, rejectEnrollment), /do not resend/);
    assert.equal(setupCalls, 1);
    setup = await readMerchantFiscalOnboarding(container, setupEnv);
    assert.equal(
      setup.identities.find((i) => i.version === savedDevice.version).state,
      "rejected",
    );
    const retire = {
      ...auth,
      operation: "retire",
      version: savedDevice.version,
      confirmation: "retire_simulation_identity",
    };
    setup = await runSetup(retire);
    assert.equal(
      setup.identities.find((i) => i.version === savedDevice.version).retired,
      true,
    );
    await runSetup(retire);
    assert.equal(
      Number(
        (
          await db("zatca_merchant_setup_event")
            .where({ version: savedDevice.version, operation: "retire" })
            .count("* as n")
            .first()
        ).n,
      ),
      1,
    );
    assert.equal(
      (
        await db("zatca_simulation_identity")
          .where({ version: savedDevice.version })
          .first()
      ).sealed_private_key,
      null,
    );
    await assert.rejects(runSetup(enroll), /unavailable/);
    for (const mutate of [
      () =>
        db("zatca_merchant_setup_event")
          .where({ version: savedDevice.version })
          .delete(),
      () =>
        db("zatca_merchant_setup_event")
          .where({ version: savedDevice.version })
          .update({ actor_id: "user_other" }),
      () => db.raw("truncate zatca_merchant_setup_event"),
    ])
      await assert.rejects(mutate(), /immutable/);
    const unknownPrepare = {
      ...prepare,
      key: randomBytes(16).toString("hex"),
      identity: { ...prepare.identity, common_name: "Unknown result device" },
    };
    setup = await runSetup(unknownPrepare);
    const unknownVersion = setup.identities.find(
      (i) => i.identity.common_name === "Unknown result device",
    ).version;
    setup = await runSetup({ ...enroll, version: unknownVersion }, async () => {
      throw Error("Synthetic lost response");
    });
    const uncertain = setup.identities.find(
      (i) => i.version === unknownVersion,
    );
    assert.equal(uncertain.state, "unconfirmed");
    assert.equal(uncertain.reconciliation_required, true);
    await assert.rejects(
      runSetup({ ...enroll, version: unknownVersion }),
      /do not resend/,
    );
    console.log(
      "PASS merchant Saudi setup: real native persistence, encrypted/idempotent preparation, safe projection, enrollment opt-in, concurrent single dispatch, unknown-result reconciliation, immutable owner history and irreversible retirement; synthetic authority only",
    );
  } finally {
    for (const [name, value] of Object.entries(savedVaultEnv)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
  console.log(
    "PASS actual native fiscal module migration/service/ORM, immutable snapshots, encrypted versioned simulation identity retirement, snapshot-bound unsigned Saudi preparation and durable single-dispatch simulation outbox; synthetic authority response does not promote invoice status; unpaid preparation is not issuance/payment validation; order unchanged",
  );
};
