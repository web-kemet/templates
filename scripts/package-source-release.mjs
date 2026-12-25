// Offline project-only source archive. No deployment, provider access or release approval.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
import {
  releaseCandidate,
  selectReleasePaths,
  assertReleaseModes,
} from "./lib/source-release.mjs";
const root = resolve(import.meta.dirname, "..");
const git = (args) =>
  execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 8 * 1024 * 1024,
  });
const split = (text) => text.split("\0").filter(Boolean);
if (process.argv.length > 2)
  throw Error(
    "This command packages the current committed source only; no arguments accepted",
  );
const commit = git(["rev-parse", "HEAD"]).trim();
const tree = git(["rev-parse", "HEAD^{tree}"]).trim();
const entries = split(git(["ls-tree", "-r", "-z", "HEAD"])).map((record) => {
  const tab = record.indexOf("\t");
  return {
    mode: record.slice(0, tab).split(" ")[0],
    path: record.slice(tab + 1),
  };
});
assertReleaseModes(entries);
const paths = selectReleasePaths(
  split(git(["ls-tree", "-r", "--name-only", "-z", "HEAD"])),
);
const dirty = split(git(["diff", "HEAD", "--name-only", "-z"])).filter(
  releaseCandidate,
);
const untracked = split(
  git(["ls-files", "--others", "--exclude-standard", "-z"]),
).filter(releaseCandidate);
if (dirty.length || untracked.length)
  throw Error(
    "Commit application changes before packaging. No working-tree/private files are exported.",
  );
const dir = resolve(root, ".local/releases", commit);
await mkdir(resolve(root, ".local/releases"), { recursive: true, mode: 0o700 });
await mkdir(dir, { mode: 0o700 }); // Refuse overwriting a previous artifact.
const name = `merchant-source-${commit.slice(0, 12)}.tar.gz`;
try {
  execFileSync(
    "git",
    [
      "archive",
      "--format=tar.gz",
      "--prefix=merchant/",
      "--output=" + resolve(dir, name),
      "HEAD",
      "--",
      ...paths,
    ],
    { cwd: root, stdio: "pipe", maxBuffer: 1024 * 1024 },
  );
  const bytes = await readFile(resolve(dir, name));
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const manifest = {
    schema: "merchant-source-release-v1",
    source_commit: commit,
    source_tree: tree,
    application_version:
      JSON.parse(git(["show", "HEAD:package.json"])).version ?? null,
    archive: name,
    archive_sha256: sha256,
    archive_bytes: bytes.length,
    source_files: paths.length,
    contains: [
      "application source",
      "workspace lockfile and patches",
      "existing operator scripts",
      "tests",
      "deployment recipes",
      "documentation and required notices",
    ],
    excludes: [
      "git history",
      "other templates",
      "design previews",
      "runtime databases/media",
      "private env/configuration/credentials",
      "node_modules",
      "generated builds",
      "old bundles",
    ],
    deployment_authorized: false,
    production_payment_accepted: false,
    fiscal_compliance_accepted: false,
    warning:
      "Source candidate only. Test-only payment gates remain closed for production; provider, target and jurisdictional acceptance are not established by packaging.",
  };
  await writeFile(
    resolve(dir, "RELEASE.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    { mode: 0o600 },
  );
  await writeFile(resolve(dir, "SHA256SUMS"), `${sha256}  ${name}\n`, {
    mode: 0o600,
  });
  console.log(
    `Created ${dir}/${name}\nManifest and SHA256SUMS saved alongside it. No secrets, data, deployment or production approval included.`,
  );
} catch (error) {
  await rm(dir, { recursive: true, force: true });
  throw error;
}
