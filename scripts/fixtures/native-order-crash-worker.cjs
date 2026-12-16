// Spawned ONLY by the disposable admission fixture. Intentionally killed by its parent.
const assert = require("node:assert/strict");
const { readFile, writeFile } = require("node:fs/promises");
const { resolve } = require("node:path");
const { Modules } = require("@medusajs/framework/utils");
exports.default = async function ({ container }) {
  // Do not leave an orphan worker if the outer harness is itself terminated.
  const watchdog = setTimeout(() => process.exit(71), 45000);
  watchdog.unref();
  assert.equal(process.env.CHECKOUT_NATIVE_PROBE_DIR, process.cwd());
  assert.match(
    process.cwd(),
    /[/\\]\.local[/\\]checkout-native-schema-[^/\\]+[/\\]project$/,
  );
  assert.equal(new URL(process.env.DATABASE_URL).username, "schema_test");
  const descriptor = JSON.parse(
    await readFile(resolve(process.cwd(), "crash-input.json"), "utf8"),
  );
  const order = await container
    .resolve(Modules.ORDER)
    .createOrders(descriptor.input);
  if (descriptor.mode === "committed") {
    await writeFile(
      resolve(process.cwd(), "crash-committed.json"),
      JSON.stringify({ id: order.id }),
      { mode: 0o600 },
    );
    await new Promise(() => setInterval(() => {}, 1000));
  }
};
