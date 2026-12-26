const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve("apps/backend/package.json"));
const { createZatcaSimulationClient } = req(
  "./.medusa/server/src/lib/fiscal/zatca-simulation-client.js",
);
const credentials = {
  binary_security_token: Buffer.from(
    "SYNTHETIC_CSID_NOT_A_CERTIFICATE",
  ).toString("base64"),
  secret: "PRIVATE_SECRET_SENTINEL",
};
const invoice = Buffer.from(
  "<Invoice>synthetic transport fixture, not signed</Invoice>",
).toString("base64");
const input = (operation = "reporting") => ({
  operation,
  uuid: "4f45abc0-dc9e-4b65-b229-caa94e883f8c",
  invoice_hash: Buffer.alloc(32, 1).toString("base64"),
  invoice,
});
const validation = (status = "PASS", warnings = [], errors = []) => ({
  status,
  warningMessages: warnings,
  errorMessages: errors,
});
const response = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
async function run(body, operation = "reporting", status = 200) {
  let calls = 0;
  const client = createZatcaSimulationClient(credentials, async () => {
    calls++;
    return response(body, status);
  });
  const result = await client.submit(input(operation));
  assert.equal(calls, 1);
  assert.equal(result.automatic_retry_allowed, false);
  assert.equal(result.environment, "simulation");
  return result;
}
test("simulation client fixes endpoint, version, credentials and exact request projection without a production escape hatch", async () => {
  for (const [operation, path] of [
    ["reporting", "invoices/reporting/single"],
    ["clearance", "invoices/clearance/single"],
    ["compliance", "compliance/invoices"],
  ]) {
    const client = createZatcaSimulationClient(
      credentials,
      async (url, options) => {
        assert.equal(
          url,
          "https://gw-fatoora.zatca.gov.sa/e-invoicing/simulation/" + path,
        );
        assert.equal(options.method, "POST");
        assert.equal(options.redirect, "error");
        assert.equal(options.credentials, "omit");
        assert.equal(options.cache, "no-store");
        assert.equal(options.headers["Accept-Version"], "V2");
        assert.equal(options.headers["Accept-Language"], "en");
        assert.equal(
          options.headers.Authorization,
          "Basic " +
            Buffer.from(
              credentials.binary_security_token + ":" + credentials.secret,
            ).toString("base64"),
        );
        assert.deepEqual(JSON.parse(options.body), {
          invoiceHash: input().invoice_hash,
          uuid: input().uuid,
          invoice,
        });
        assert.ok(options.signal instanceof AbortSignal);
        if (operation === "clearance")
          assert.equal(options.headers["Clearance-Status"], "1");
        return response({});
      },
    );
    assert.equal(
      (await client.submit(input(operation))).outcome,
      "unconfirmed",
    );
  }
});
test("malformed, oversized and configurable-environment requests are refused before transport", async () => {
  let calls = 0;
  const client = createZatcaSimulationClient(credentials, async () => {
    calls++;
    throw Error();
  });
  for (const patch of [
    { environment: "production" },
    { url: "https://other.invalid" },
    { operation: "__proto__" },
    { operation: "production" },
    { uuid: "bad" },
    { invoice_hash: "AAAA" },
    { invoice: "<raw XML>" },
    { invoice: Buffer.alloc(1024 * 1024 + 1).toString("base64") },
    { invoice: "AB==" },
    { invoice: "" },
  ])
    await assert.rejects(client.submit({ ...input(), ...patch }), /Invalid/);
  assert.equal(calls, 0);
  for (const value of [
    { ...credentials, environment: "production" },
    { ...credentials, secret: "\r\nsecret" },
    { ...credentials, binary_security_token: "token:injection" },
    { ...credentials, secret: credentials.binary_security_token },
  ])
    assert.throws(() => createZatcaSimulationClient(value), /Invalid/);
});
test("HTTP success alone, mismatched operation and malformed authority results never become acceptance", async () => {
  for (const body of [
    {},
    { validationResults: validation() },
    { validationResults: validation(), reportingStatus: "NOT_REPORTED" },
    {
      validationResults: validation(),
      reportingStatus: "REPORTED",
      clearanceStatus: "CLEARED",
    },
    {
      validationResults: validation("PASS", [{ code: "warning" }]),
      reportingStatus: "REPORTED",
    },
    { validationResults: validation("ERROR"), reportingStatus: "REPORTED" },
  ])
    assert.equal((await run(body)).outcome, "unconfirmed");
  assert.equal(
    (
      await run(
        {
          validationResults: validation(),
          clearanceStatus: "CLEARED",
          clearedInvoice: invoice,
        },
        "reporting",
      )
    ).outcome,
    "unconfirmed",
  );
  assert.equal(
    (
      await run(
        { validationResults: validation(), reportingStatus: "REPORTED" },
        "compliance",
      )
    ).outcome,
    "unconfirmed",
  );
  assert.equal(
    (
      await run(
        { validationResults: validation(), reportingStatus: "REPORTED" },
        "reporting",
        409,
      )
    ).outcome,
    "unconfirmed",
  );
});
test("explicit reported/cleared/compliance evidence is operation-specific; warnings are counted without authority text leakage", async () => {
  const reported = await run(
    {
      validationResults: validation("WARNING", [
        { code: "WARN", message: credentials.secret },
      ]),
      reportingStatus: "REPORTED",
      secret: credentials.secret,
    },
    "reporting",
    202,
  );
  assert.equal(reported.outcome, "reported");
  assert.equal(reported.warning_count, 1);
  assert.equal(JSON.stringify(reported).includes(credentials.secret), false);
  assert.equal(
    (
      await run(
        { validationResults: validation(), clearanceStatus: "CLEARED" },
        "clearance",
      )
    ).outcome,
    "unconfirmed",
  );
  assert.equal(
    (
      await run(
        {
          validationResults: validation(),
          clearanceStatus: "CLEARED",
          clearedInvoice: "not base64",
        },
        "clearance",
      )
    ).outcome,
    "unconfirmed",
  );
  const cleared = await run(
    {
      validationResults: validation(),
      clearanceStatus: "CLEARED",
      clearedInvoice: invoice,
    },
    "clearance",
  );
  assert.equal(cleared.outcome, "cleared");
  assert.equal(cleared.cleared_invoice, invoice);
  assert.equal(
    (await run({ validationResults: validation() }, "compliance")).outcome,
    "validation_passed",
  );
  const rejected = await run(
    {
      validationResults: validation(
        "ERROR",
        [],
        [{ code: "ERR", message: credentials.secret }],
      ),
      reportingStatus: "NOT_REPORTED",
    },
    "reporting",
    400,
  );
  assert.equal(rejected.outcome, "rejected");
  assert.equal(rejected.error_count, 1);
  assert.equal(JSON.stringify(rejected).includes(credentials.secret), false);
  assert.equal(
    (
      await run({
        validationResults: validation("ERROR", [], [{ code: "ERR" }]),
        reportingStatus: "REPORTED",
      })
    ).outcome,
    "unconfirmed",
  );
});
test("transport failures, auth refusal, wrong MIME, malformed JSON and oversized streams are bounded and never automatically retried", async () => {
  for (const factory of [
    () => {
      throw Error(credentials.secret);
    },
    () => new Response(credentials.secret, { status: 401 }),
    () => new Response(credentials.secret, { status: 403 }),
    () => new Response(credentials.secret, { status: 429 }),
    () => new Response(credentials.secret, { status: 500 }),
    () =>
      new Response("<html>" + credentials.secret, {
        headers: { "content-type": "text/html" },
      }),
    () =>
      new Response("{bad json", {
        headers: { "content-type": "application/json" },
      }),
    () =>
      new Response(" ".repeat(2 * 1024 * 1024 + 1), {
        headers: { "content-type": "application/json" },
      }),
  ]) {
    let calls = 0;
    const result = await createZatcaSimulationClient(credentials, async () => {
      calls++;
      return factory();
    }).submit(input());
    assert.equal(calls, 1);
    assert.equal(result.automatic_retry_allowed, false);
    assert.ok(
      ["unconfirmed", "authentication_failed"].includes(result.outcome),
    );
    assert.equal(JSON.stringify(result).includes(credentials.secret), false);
  }
});
test("a maximum-sized canonical base64 document is bounded without regex recursion or request retries", async () => {
  let calls = 0;
  const client = createZatcaSimulationClient(credentials, async () => {
    calls++;
    return response({
      validationResults: validation(),
      reportingStatus: "REPORTED",
    });
  });
  const result = await client.submit({
    ...input(),
    invoice: Buffer.alloc(1024 * 1024, 65).toString("base64"),
  });
  assert.equal(result.outcome, "reported");
  assert.equal(calls, 1);
});

test("oversized multi-chunk responses are cancelled and issue messages are never returned", async () => {
  let cancelled = false,
    chunks = 0;
  const stream = new ReadableStream({
    pull(controller) {
      chunks++;
      controller.enqueue(new Uint8Array(1024 * 1024));
    },
    cancel() {
      cancelled = true;
    },
  });
  const result = await createZatcaSimulationClient(
    credentials,
    async () =>
      new Response(stream, { headers: { "content-type": "application/json" } }),
  ).submit(input());
  assert.equal(result.outcome, "unconfirmed");
  assert.equal(cancelled, true);
  assert.ok(chunks <= 4);
  const messages = Array.from({ length: 1001 }, () => ({
    code: "WARN",
    message: credentials.secret,
  }));
  assert.equal(
    (
      await run({
        validationResults: validation("WARNING", messages),
        reportingStatus: "REPORTED",
      })
    ).outcome,
    "unconfirmed",
  );
});
