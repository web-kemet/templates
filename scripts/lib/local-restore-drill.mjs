// Test-only cold physical backup/restart drill. Never accepts a target path or DATABASE_URL.
import assert from "node:assert/strict";
import {
  cp,
  mkdir,
  readFile,
  writeFile,
  readdir,
  lstat,
  access,
  stat,
  realpath,
  rm,
  chmod,
} from "node:fs/promises";
import { resolve, join, relative, dirname, basename } from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import EmbeddedPostgres from "embedded-postgres";

// An integrity manifest detects accidental loss/corruption, not malicious replacement.
export async function treeManifest(directory) {
  const result = {};
  async function walk(path) {
    for (const name of (await readdir(path)).sort()) {
      const file = join(path, name),
        info = await lstat(file);
      assert.ok(
        !info.isSymbolicLink(),
        "Restore fixture refuses symbolic links",
      );
      if (info.isDirectory()) await walk(file);
      else {
        assert.ok(info.isFile(), "Regular files required");
        result[relative(directory, file)] = {
          bytes: info.size,
          sha256: createHash("sha256")
            .update(await readFile(file))
            .digest("hex"),
        };
      }
    }
  }
  await walk(directory);
  return result;
}
export async function verifyTree(directory, expected) {
  assert.deepEqual(
    await treeManifest(directory),
    expected,
    "Backup integrity mismatch",
  );
}
export async function runLocalRestoreDrill({
  temporary,
  project,
  pg,
  port,
  password,
  runMedusa,
}) {
  const root = resolve(import.meta.dirname, "../..");
  assert.equal(
    dirname(temporary),
    resolve(root, ".local"),
    "Disposable fixture directory required",
  );
  assert.match(
    basename(temporary),
    /^checkout-native-schema-[A-Za-z0-9]{6}$/,
    "Disposable fixture directory required",
  );
  assert.equal(await realpath(temporary), temporary, "No linked fixture root");
  const source = join(temporary, "data"),
    backup = join(temporary, "cold-backup"),
    restored = join(temporary, "restored");
  const privateDir = join(project, "restore-private"),
    media = join(temporary, "source-media");
  await mkdir(privateDir, { mode: 0o700 });
  await mkdir(media, { mode: 0o700 });
  const config = {
    env: {
      MERCHANT_TEST_CHECKOUT_ENABLED: "true",
      PAYMENT_CHECKOUT_STAGE: "isolated-staging",
      PAYMENT_INSTALLATION_ID: "local-restoration-test",
      PAYMENT_CREDENTIAL_ACTIVE_KEY_ID: "key1",
      PAYMENT_CREDENTIAL_KEYS: JSON.stringify({
        key1: randomBytes(32).toString("base64"),
      }),
      PAYMENT_CHECKOUT_BRIDGE_SECRET: randomBytes(32).toString("hex"),
      PAYMENT_STOREFRONT_ORIGIN: "https://store.example.test",
      GATEWAY_SETTINGS_DRAFT_ENABLED: "true",
      GATEWAY_SETTINGS_OWNER_IDS: "user_test",
    },
    credentials: {
      secret_key: "sk_test_syntheticRestoration",
      publishable_key: "pk_test_syntheticRestoration",
      webhook_secret: randomBytes(32).toString("hex"),
    },
  };
  await writeFile(join(privateDir, "config.json"), JSON.stringify(config), {
    mode: 0o600,
  });
  const require = createRequire(resolve(root, "apps/backend/package.json"));
  await require("sharp")({
    create: { width: 4, height: 4, channels: 3, background: "#63cbbb" },
  })
    .webp()
    .toFile(join(media, "preserved-product.webp"));
  await runMedusa(["exec", "./native-restored-upgrade.cjs"], "restore-seed", {
    CHECKOUT_RESTORE_PHASE: "seed",
  });
  // All app exec processes exited; cleanly stop PostgreSQL before copying its files.
  await pg.stop();
  await assert.rejects(access(join(source, "postmaster.pid")));
  await mkdir(backup, { mode: 0o700 });
  await cp(source, join(backup, "postgres"), {
    recursive: true,
    errorOnExist: true,
    force: false,
  });
  await cp(media, join(backup, "media"), {
    recursive: true,
    errorOnExist: true,
    force: false,
  });
  await cp(privateDir, join(backup, "private"), {
    recursive: true,
    errorOnExist: true,
    force: false,
  });
  const manifest = await treeManifest(backup);
  await writeFile(
    join(temporary, "backup-manifest.json"),
    JSON.stringify(manifest),
    { mode: 0o600 },
  );
  assert.ok(
    Object.keys(manifest).length > 100,
    "A real PostgreSQL data tree must be present",
  );
  await verifyTree(backup, manifest);
  // Deliberately corrupt media: fail integrity validation before any restore starts.
  const original = await readFile(join(backup, "media/preserved-product.webp"));
  await writeFile(join(backup, "media/preserved-product.webp"), "corrupt");
  await assert.rejects(
    verifyTree(backup, manifest),
    /Backup integrity mismatch/,
  );
  await writeFile(join(backup, "media/preserved-product.webp"), original);
  await verifyTree(backup, manifest);
  await cp(backup, restored, {
    recursive: true,
    errorOnExist: true,
    force: false,
  });
  await chmod(join(restored, "postgres"), 0o700);
  await verifyTree(restored, manifest);
  // Delete the original fixture media/config so subsequent checks cannot fall back to them.
  // Simulate total source loss only inside the guarded disposable fixture directory.
  await rm(source, { recursive: true });
  await assert.rejects(access(source));
  await rm(media, { recursive: true });
  await rm(privateDir, { recursive: true });
  await cp(join(restored, "private"), privateDir, {
    recursive: true,
    errorOnExist: true,
    force: false,
  });
  assert.deepEqual(
    await readFile(join(privateDir, "config.json")),
    await readFile(join(backup, "private/config.json")),
  );
  assert.equal((await stat(privateDir)).mode & 0o077, 0);
  assert.equal((await stat(join(privateDir, "config.json"))).mode & 0o077, 0);
  const image = await require("sharp")(
    join(restored, "media/preserved-product.webp"),
  ).metadata();
  assert.equal(image.format, "webp");
  assert.equal(image.width, 4);
  const restoredPg = new EmbeddedPostgres({
    databaseDir: join(restored, "postgres"),
    user: "schema_test",
    password,
    port,
    persistent: true,
    postgresFlags: ["-h", "127.0.0.1"],
    onLog() {},
    onError() {},
  });
  try {
    await restoredPg.start();
    await runMedusa(["db:migrate"], "restore-migrations");
    await runMedusa(
      ["exec", "./native-restored-upgrade.cjs"],
      "restore-upgrade",
      { CHECKOUT_RESTORE_PHASE: "restored" },
    );
    await runMedusa(
      ["exec", "./native-restored-upgrade.cjs"],
      "restore-repeat-check",
      { CHECKOUT_RESTORE_PHASE: "upgraded" },
    );
    await restoredPg.stop();
    await restoredPg.start();
    await runMedusa(
      ["exec", "./native-restored-upgrade.cjs"],
      "restore-cold-restart",
      { CHECKOUT_RESTORE_PHASE: "restarted" },
    );
  } finally {
    await restoredPg.stop();
  }
  await verifyTree(backup, manifest);
  console.log(
    "PASS: real cold PostgreSQL/media/private-config backup, corruption refusal, independent restored copy, credential namespace retention, migration rerun, upgrade and restart; no target/off-host/provider acceptance",
  );
}
