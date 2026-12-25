import test from "node:test";
import assert from "node:assert/strict";
import {
  releaseCandidate,
  releasePathSafe,
  selectReleasePaths,
  assertReleaseModes,
} from "../scripts/lib/source-release.mjs";
const required = [
  "package.json",
  "pnpm-lock.yaml",
  "Dockerfile",
  "THIRD_PARTY_NOTICES.md",
  "deploy/compose.yaml",
  "apps/backend/package.json",
  "apps/storefront/package.json",
  "apps/dashboard/package.json",
];
test("source release contains application/lockfile/licenses but never the whole templates repository", () => {
  for (const path of [
    ...required,
    "apps/storefront/public/licenses.txt",
    "docs/licenses/InApp-MIT.txt",
    "deploy/.env.example",
    "apps/backend/.env.example",
    "scripts/compose.sh",
    "patches/node-schedule@2.1.2.patch",
  ])
    assert.equal(releaseCandidate(path) && releasePathSafe(path), true, path);
  for (const path of [
    "_templates/other/index.html",
    "design-previews/screenshot.png",
    "bubbles-project.zip",
    "deliverables/old.zip",
    ".git/config",
    ".local/accounts.json",
    "handoff-files/old.zip",
  ])
    assert.equal(releaseCandidate(path), false, path);
  assert.deepEqual(
    selectReleasePaths([...required, "_templates/other/index.html"]),
    required.toSorted(),
  );
});
test("release refuses unsafe tracked paths rather than silently exporting env, runtime data, keys or nested artifacts", () => {
  for (const path of [
    "apps/backend/.env",
    "apps/storefront/.env.local",
    "deploy/private.env",
    "deploy/key.pem",
    "deploy/db.sql",
    "apps/backend/static/private.jpg",
    "apps/backend/private-uploads/input.pdf",
    "apps/dashboard/.next/build.js",
    "packages/ui/node_modules/key.js",
    "apps/../private",
    "apps/a\\b",
    "apps/link\nsecret",
    "docs/archive.zip",
  ])
    assert.equal(releasePathSafe(path), false, path);
  assert.throws(
    () => selectReleasePaths([...required, "deploy/.env"]),
    /Unsafe tracked/,
  );
  assert.throws(
    () => selectReleasePaths(required.filter((path) => path !== "Dockerfile")),
    /Missing release/,
  );
});

test("release refuses source symlinks/submodules and keeps executable operator scripts", () => {
  assertReleaseModes([{ path: "scripts/compose.sh", mode: "100755" }]);
  for (const mode of ["120000", "160000"])
    assert.throws(
      () => assertReleaseModes([{ path: "apps/private-link", mode }]),
      /not links/,
    );
});
