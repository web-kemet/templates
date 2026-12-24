import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  writeFile,
  rm,
  symlink,
  readFile,
} from "node:fs/promises";
import { resolve, join } from "node:path";
import {
  treeManifest,
  verifyTree,
  runLocalRestoreDrill,
} from "../scripts/lib/local-restore-drill.mjs";
const root = resolve(import.meta.dirname, "..");
test("restore integrity detects changed/missing/extra files; never prints or embeds file contents", async () => {
  const dir = await mkdtemp(join(root, ".local/restore-manifest-"));
  try {
    await mkdir(join(dir, "media"));
    await writeFile(join(dir, "private-config"), "synthetic-private-value", {
      mode: 0o600,
    });
    await writeFile(join(dir, "media/image"), Buffer.from([0, 255, 10]));
    const expected = await treeManifest(dir);
    assert.equal(
      JSON.stringify(expected).includes("synthetic-private-value"),
      false,
    );
    assert.equal(expected["private-config"].bytes, 23);
    await verifyTree(dir, expected);
    await writeFile(join(dir, "media/image"), Buffer.from([0, 254, 10]));
    await assert.rejects(verifyTree(dir, expected), /integrity mismatch/);
    await writeFile(join(dir, "media/image"), Buffer.from([0, 255, 10]));
    await verifyTree(dir, expected);
    await rm(join(dir, "media/image"));
    await assert.rejects(verifyTree(dir, expected), /integrity mismatch/);
    await writeFile(join(dir, "media/image"), Buffer.from([0, 255, 10]));
    await writeFile(join(dir, "unexpected"), "extra");
    await assert.rejects(verifyTree(dir, expected), /integrity mismatch/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("restore manifest refuses symlinks instead of reading an outside target", async () => {
  const dir = await mkdtemp(join(root, ".local/restore-manifest-"));
  try {
    await symlink(join(root, "package.json"), join(dir, "outside-link"));
    await assert.rejects(treeManifest(dir), /symbolic links/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
test("test-only destructive source-loss drill refuses repository/target/arbitrary directories before any PG action", async () => {
  let calls = 0;
  for (const path of [
    root,
    resolve(root, ".local"),
    "/tmp/checkout-native-schema-ABC123",
    resolve(root, ".local/checkout-native-schema-ABC123/subdir"),
  ])
    await assert.rejects(
      runLocalRestoreDrill({
        temporary: path,
        pg: {
          stop() {
            calls++;
          },
        },
        runMedusa() {
          calls++;
        },
      }),
      /Disposable fixture directory required/,
    );
  assert.equal(calls, 0);
  assert.ok(
    JSON.parse(await readFile(resolve(root, "package.json"), "utf8")).name,
  );
});
