const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve } = require("node:path");
const req = createRequire(resolve("apps/backend/package.json"));
const { passwordChangeInput, changeOwnPassword } = req(
  "./.medusa/server/src/lib/change-password.js",
);
const valid = {
  current_password: "original-password",
  new_password: "replacement-password-123",
  mfa_code: "",
};
test("password change is bounded, rejects email/actor injection, repetition and invalid MFA", () => {
  for (const actor of ["customer", "user"]) {
    assert.equal(
      passwordChangeInput(valid, actor).password,
      valid.new_password,
    );
    for (const body of [
      null,
      [],
      { ...valid, email: "other@example.test" },
      { ...valid, actor_id: "other" },
      { ...valid, new_password: valid.current_password },
      { ...valid, current_password: "" },
      { ...valid, new_password: "short" },
      { ...valid, new_password: "x".repeat(129) },
      { ...valid, mfa_code: "invalid" },
    ])
      assert.throws(() => passwordChangeInput(body, actor));
  }
  assert.equal(
    passwordChangeInput({ ...valid, new_password: "x".repeat(12) }, "customer")
      .password.length,
    12,
  );
  assert.throws(() =>
    passwordChangeInput({ ...valid, new_password: "x".repeat(12) }, "user"),
  );
});
test("password changes fail closed without configured durable auth protection", async () => {
  const saved = process.env.AUTH_RATE_LIMIT_ENABLED;
  try {
    process.env.AUTH_RATE_LIMIT_ENABLED = "false";
    await assert.rejects(
      changeOwnPassword(
        {
          resolve() {
            throw Error("must not access services");
          },
        },
        "customer",
        {},
        valid,
      ),
      /Unavailable/,
    );
  } finally {
    if (saved === undefined) delete process.env.AUTH_RATE_LIMIT_ENABLED;
    else process.env.AUTH_RATE_LIMIT_ENABLED = saved;
  }
});
