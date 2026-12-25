// Explicit application distribution boundary, not a whole-template-repository export.
const roots = [
  "apps/",
  "packages/",
  "patches/",
  "tools/",
  "scripts/",
  "tests/",
  "deploy/",
  "docs/",
  "assets/bubbles-media/",
];
const files = new Set([
  "README.md",
  "ARCHITECTURE.md",
  "DESIGN.md",
  "REQUIREMENTS-AND-ROADMAP.md",
  "THIRD_PARTY_NOTICES.md",
  "Dockerfile",
  "compose.yaml",
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "turbo.json",
  ".gitignore",
  ".dockerignore",
  ".env.example",
  "components.json",
]);
export function releaseCandidate(path) {
  return files.has(path) || roots.some((root) => path.startsWith(root));
}
export function releasePathSafe(path) {
  if (
    !path ||
    path.startsWith("/") ||
    /[\x00-\x1f\\]/.test(path) ||
    path.split("/").some((p) => !p || p === "." || p === "..")
  )
    return false;
  if (
    path
      .split("/")
      .some((p) =>
        [
          ".git",
          "node_modules",
          ".next",
          ".medusa",
          ".local",
          ".turbo",
          "private-uploads",
          "test-results",
          "playwright-report",
          "coverage",
        ].includes(p),
      )
  )
    return false;
  const base = path.split("/").at(-1);
  if (
    (base === ".env" || base.startsWith(".env.") || base.endsWith(".env")) &&
    !base.endsWith(".env.example")
  )
    return false;
  if (/\.(pem|p12|pfx|key|sql|dump|zip|tgz|tar|gz|tsbuildinfo)$/i.test(base))
    return false;
  if (path.startsWith("apps/backend/static/")) return false;
  return true;
}
export function selectReleasePaths(paths) {
  const selected = paths.filter(releaseCandidate);
  for (const path of selected)
    if (!releasePathSafe(path))
      throw Error("Unsafe tracked release path: " + path);
  for (const required of [
    "package.json",
    "pnpm-lock.yaml",
    "Dockerfile",
    "THIRD_PARTY_NOTICES.md",
    "deploy/compose.yaml",
    "apps/backend/package.json",
    "apps/storefront/package.json",
    "apps/dashboard/package.json",
  ])
    if (!selected.includes(required))
      throw Error("Missing release source: " + required);
  return selected.sort();
}

export function assertReleaseModes(entries) {
  for (const { path, mode } of entries)
    if (releaseCandidate(path) && !["100644", "100755"].includes(mode))
      throw Error(
        "Release source must be regular files, not links/submodules: " + path,
      );
}
