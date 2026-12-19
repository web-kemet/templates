const test = require("node:test");
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { resolve, join } = require("node:path");
const { mkdtemp, writeFile, chmod, symlink, rm } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const req = createRequire(resolve("apps/backend/package.json"));
const { readFirstMerchantCredentials } = req(
  "./.medusa/server/src/lib/first-merchant.js",
);
test("first merchant credentials require private bounded regular files; never return credential contents in errors", async () => {
  const temp = await mkdtemp(join(tmpdir(), "first-merchant-"));
  const path = join(temp, "credentials.json");
  const secret = {
    email: "Merchant@Example.test",
    password: "private-test-password-not-production",
  };
  try {
    await writeFile(path, JSON.stringify(secret), { mode: 0o600 });
    assert.deepEqual(await readFirstMerchantCredentials(path), {
      ...secret,
      email: "merchant@example.test",
    });
    await chmod(path, 0o644);
    await assert.rejects(
      readFirstMerchantCredentials(path),
      /contents withheld/,
    );
    await chmod(path, 0o600);
    const link = join(temp, "link");
    await symlink(path, link);
    await assert.rejects(readFirstMerchantCredentials(link));
    await assert.rejects(
      readFirstMerchantCredentials(temp),
      /contents withheld/,
    );
    for (const value of [
      { ...secret, password: "short" },
      { ...secret, extra: "field" },
      { ...secret, password: "x".repeat(5000) },
      { ...secret, email: "bad-email" },
      [],
    ]) {
      await writeFile(path, JSON.stringify(value));
      await assert.rejects(
        readFirstMerchantCredentials(path),
        (e) =>
          !e.message.includes(secret.password) &&
          /contents withheld/.test(e.message),
      );
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
