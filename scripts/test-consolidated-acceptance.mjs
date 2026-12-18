// Local acceptance only. Never loads deployment .env or contacts a merchant host/provider.
import { spawn } from "node:child_process";
import { mkdir, writeFile, open } from "node:fs/promises";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
const root = resolve(import.meta.dirname, "..");
const dir = resolve(root, ".local", `acceptance-${randomUUID()}`);
await mkdir(dir, { recursive: true, mode: 0o700 });
const report = {
  schema: "local-acceptance-v1",
  scope: "local-disposable-and-synthetic-only",
  local_status: "running",
  deployment_status: "blocked",
  checks: [],
  blocked: [
    {
      id: "functionality",
      reason:
        "Complete analytics, merchant management/lifecycle gaps and legal invoice workflow are not complete. See docs/CURRENT-CHECKLIST.md.",
    },
    {
      id: "runtime",
      reason:
        "Target Docker/HTTPS/storage/worker runtime, authenticated deployed HTTP and realistic load have no acceptance evidence.",
    },
    {
      id: "external-integrations",
      reason:
        "Real gateway sandbox and inbox delivery require privately configured approved accounts, keys and sender/domain eligibility; intentionally deferred.",
    },
    {
      id: "compliance",
      reason:
        "ZATCA is persistence scaffold only. Fiscal implementation, authority validation and qualified jurisdictional review remain open.",
    },
    {
      id: "recovery",
      reason:
        "Second-brand clean install, restored-copy upgrades, off-host backup restoration and target restart/no-replay acceptance remain open.",
    },
  ],
};
const suites = [
  ["workspace-typecheck", "pnpm", ["typecheck"]],
  ["backend-build", "pnpm", ["--filter", "@bubbles/backend", "build"]],
  [
    "focused-regressions",
    "node",
    [
      "--experimental-strip-types",
      "--test",
      "tests/merchant-validation.test.mjs",
      "tests/bulk-import.test.cjs",
      "tests/merchant-reports.test.cjs",
      "tests/report-ranges.test.cjs",
      "tests/report-jobs.test.cjs",
      "tests/movement-reports.test.cjs",
      "tests/merchant-customers.test.cjs",
      "tests/merchant-localization.test.mjs",
      "tests/merchant-taxonomy.test.cjs",
      "tests/order-operations.test.mjs",
      "tests/order-refunds.test.cjs",
      "tests/merchant-email.test.cjs",
      "tests/order-email.test.mjs",
      "tests/notification-providers.test.cjs",
      "tests/native-order-email.test.mjs",
      "tests/refund-order-email.test.mjs",
    ],
  ],
  [
    "disposable-native-schema",
    "node",
    ["scripts/test-checkout-native-schema.mjs"],
  ],
  [
    "import-browser-synthetic-admin",
    "node",
    ["scripts/test-bulk-import-browser.mjs"],
  ],
  [
    "blog-browser-synthetic-admin",
    "node",
    ["scripts/test-blog-editor-browser.mjs"],
  ],
  [
    "customer-browser-synthetic-admin",
    "node",
    [
      "--experimental-strip-types",
      "scripts/test-merchant-customers-browser.mjs",
    ],
  ],
  [
    "turkish-dashboard-browser-synthetic-admin",
    "node",
    ["scripts/test-turkish-dashboard-browser.mjs"],
  ],
  [
    "dashboard-production-build",
    "pnpm",
    ["--filter", "@bubbles/dashboard", "build"],
  ],
  [
    "storefront-production-build",
    "pnpm",
    ["--filter", "@bubbles/storefront", "build"],
  ],
];
for (const [id, command, args] of suites) {
  const log = resolve(dir, id + ".log"),
    file = await open(log, "w", 0o600),
    start = Date.now();
  console.log(`RUN ${id}`);
  const code = await new Promise((ok) => {
    const child = spawn(command, args, {
      cwd: root,
      env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
      stdio: ["ignore", file.fd, file.fd],
    });
    const timeout = setTimeout(() => child.kill("SIGTERM"), 600000);
    let force;
    child.once("exit", () => {
      clearTimeout(timeout);
      clearTimeout(force);
    });
    child.once("error", () => ok(-1));
    child.once("close", (code) => ok(code ?? -1));
    child.once("spawn", () => {
      force = setTimeout(() => child.kill("SIGKILL"), 615000);
    });
  });
  await file.close();
  report.checks.push({
    id,
    status: code === 0 ? "passed" : "failed",
    exit_code: code,
    duration_ms: Date.now() - start,
    log,
  });
  console.log(`${code === 0 ? "PASS" : "FAIL"} ${id}`);
  // A failed build must not let old generated output masquerade as current evidence.
  if (code !== 0 && ["workspace-typecheck", "backend-build"].includes(id))
    break;
}
report.local_status =
  report.checks.length === suites.length &&
  report.checks.every((c) => c.status === "passed")
    ? "passed"
    : "failed";
await writeFile(
  resolve(dir, "report.json"),
  JSON.stringify(report, null, 2) + "\n",
  { mode: 0o600 },
);
console.log(
  `Local acceptance: ${report.local_status}. Deployment acceptance: BLOCKED (not run).`,
);
console.log(`Evidence: ${dir}/report.json`);
process.exitCode =
  report.local_status !== "passed"
    ? 1
    : process.argv.includes("--require-deployment")
      ? 2
      : 0;
