const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve("apps/backend/package.json"));
const { registrationProfile, completeCustomerRegistration } = req(
  "./.medusa/server/src/lib/customer-registration.js",
);
test("registration accepts names only, never a posted email/customer/identity binding", () => {
  assert.deepEqual(
    registrationProfile({ first_name: " First ", last_name: "Last" }),
    { first_name: "First", last_name: "Last" },
  );
  for (const value of [
    null,
    [],
    { first_name: "First" },
    { first_name: "", last_name: "Last" },
    { first_name: "x".repeat(101), last_name: "Last" },
    { first_name: "Bad\u0000name", last_name: "Last" },
    { first_name: "First", last_name: "Last", email: "other@example.test" },
    { first_name: "First", last_name: "Last", customer_id: "cus_other" },
  ])
    assert.throws(() => registrationProfile(value));
});
test("malformed identity rejected before accessing native services", async () => {
  await assert.rejects(
    completeCustomerRegistration(
      {
        resolve() {
          throw Error("must not resolve");
        },
      },
      "user_not_identity",
      { first_name: "First", last_name: "Last" },
    ),
    /Registration unavailable/,
  );
});
test("registration handler exposes generic private failure for absent/merchant identity without touching services", async () => {
  const { POST } = req(
    "./.medusa/server/src/api/store/customer-registration/route.js",
  );
  for (const auth_context of [
    undefined,
    {
      actor_type: "user",
      actor_id: "user_test",
      auth_identity_id: "authid_test",
    },
    { actor_type: "customer" },
  ]) {
    const headers = {};
    let status, payload;
    const res = {
      setHeader(k, v) {
        headers[k] = v;
      },
      status(n) {
        status = n;
        return this;
      },
      json(v) {
        payload = v;
        return this;
      },
    };
    await POST(
      {
        auth_context,
        scope: {
          resolve() {
            throw Error("must not resolve");
          },
        },
      },
      res,
    );
    assert.equal(status, 409);
    assert.equal(headers["Cache-Control"], "private, no-store");
    assert.equal(payload.code, "registration_unavailable");
    assert.equal(JSON.stringify(payload).includes("authid_"), false);
  }
});
