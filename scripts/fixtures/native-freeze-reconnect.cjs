// New-process check ONLY for the disposable native freeze integration fixture.
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const { resolve } = require("node:path");
const { Modules } = require("@medusajs/framework/utils");
exports.default = async function ({ container }) {
  assert.equal(process.env.CHECKOUT_NATIVE_PROBE_DIR, process.cwd());
  assert.match(
    process.cwd(),
    /[/\\]\.local[/\\]checkout-native-schema-[^/\\]+[/\\]project$/,
  );
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  const { cart_id, line_id } = JSON.parse(
    await readFile(
      resolve(process.cwd(), "freeze-reconnect-input.json"),
      "utf8",
    ),
  );
  await assert.rejects(
    container
      .resolve(Modules.CART)
      .updateCarts(cart_id, { email: "new-worker-change@example.test" }),
    /Durable native admission freeze changed/,
  );
  await assert.rejects(
    container.resolve(Modules.CART).updateLineItems(line_id, { quantity: 7 }),
    /Durable native admission freeze changed/,
  );
};
