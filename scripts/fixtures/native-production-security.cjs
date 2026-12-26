// Disposable native startup only. No real domains, Redis connection, provider I/O or merchant data.
const assert = require("node:assert/strict");
const { writeFile } = require("node:fs/promises");
const { resolve } = require("node:path");
exports.default = async ({ container }) => {
  assert.equal(process.env.NODE_ENV, "production");
  assert.equal(process.cwd(), process.env.CHECKOUT_NATIVE_PROBE_DIR);
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  assert.ok(container.resolve("merchantSecurity"));
  await writeFile(
    resolve(process.cwd(), "production-security-reached"),
    "reached",
    { mode: 0o600 },
  );
  console.log(
    "PASS configured native production module initialization reached the command; no provider credentials or external transport used",
  );
};
