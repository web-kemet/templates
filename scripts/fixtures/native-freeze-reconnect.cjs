// New-process check ONLY for the disposable native freeze integration fixture.
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const { resolve, dirname } = require("node:path");
const {
  Modules,
  ContainerRegistrationKeys,
} = require("@medusajs/framework/utils");
exports.default = async function ({ container }) {
  assert.equal(process.env.CHECKOUT_NATIVE_PROBE_DIR, process.cwd());
  assert.match(
    process.cwd(),
    /[/\\]\.local[/\\]checkout-native-schema-[^/\\]+[/\\]project$/,
  );
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  const { cart_id, line_id, admission_id, order_id, payment_id } = JSON.parse(
    await readFile(
      resolve(process.cwd(), "freeze-reconnect-input.json"),
      "utf8",
    ),
  );
  await assert.rejects(
    container
      .resolve(Modules.CART)
      .updateCarts(cart_id, { email: "new-worker-change@example.test" }),
    admission_id
      ? /Admission accounting changed frozen content/
      : /Durable native admission freeze changed/,
  );
  await assert.rejects(
    container.resolve(Modules.CART).updateLineItems(line_id, { quantity: 7 }),
    admission_id
      ? /Admission accounting changed frozen content/
      : /Durable native admission freeze changed/,
  );
  if (admission_id) {
    const { completePreparedAdmission } = require(
      resolve(
        dirname(process.env.CHECKOUT_ORDER_QUOTE_MODULE),
        "complete-prepared-admission.js",
      ),
    );
    const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION);
    const replay = await db.transaction((trx) =>
      completePreparedAdmission(trx, admission_id),
    );
    assert.equal(replay.order_id, order_id);
    assert.equal(replay.phase, "accounted");
    await assert.rejects(
      db("payment").where({ id: payment_id }).update({ amount: 1 }),
      /Admission native payment changed/,
    );
    await assert.rejects(
      db("cart").where({ id: cart_id }).update({ completed_at: null }),
      /Admission paid graph changed/,
    );
  }
};
