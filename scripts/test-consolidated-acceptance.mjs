// Local acceptance only. Never loads deployment .env or contacts a merchant host/provider.
import { spawn } from "node:child_process";
import { mkdir, writeFile, open } from "node:fs/promises";
import { resolve } from "node:path";
import { existsSync } from "node:fs";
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
        "Production/live-mode payment admission and applicable legal invoice issuance are not complete; local analytics/lifecycle implementation is not being relabelled as missing. See docs/IMPLEMENTATION-RECONCILIATION.md.",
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
        "Saudi merchant simulation onboarding UI, XML signing and durable artifacts exist. Production merchant onboarding, authority-ready fiscal issuance, trusted order/refund wiring, authority validation and qualified jurisdictional review remain incomplete.",
    },
    {
      id: "recovery",
      reason:
        "Independent-brand native installs and cold restored-copy upgrades have local evidence. Actual target/off-host backup and in-flight worker restart acceptance remain open.",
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
      "tests/customer-auth-http.test.mjs",
      "tests/merchant-http-isolation.test.mjs",
      "tests/auth-abuse.test.cjs",
      "tests/change-password.test.cjs",
      "tests/customer-registration.test.cjs",
      "tests/first-merchant.test.cjs",
      "tests/merchant-cookie-policy.test.mjs",
      "tests/merchant-login-flow.test.cjs",
      "tests/email-monitoring.test.mjs",
      "tests/customer-email-settings.test.mjs",
      "tests/checkout-bridge-configuration.test.cjs",
      "tests/saudi-merchant-onboarding.test.cjs",
      "tests/gateway-account-check.test.mjs",
      "tests/payment-connection-merchant-activation.test.cjs",
      "tests/payment-connection-gateway-drafts.test.cjs",
      "tests/source-release.test.mjs",
      "tests/private-http.test.mjs",
      "tests/fiscal-sandbox.test.mjs",
      "tests/zatca-simulation-client.test.cjs",
      "tests/zatca-simulation-outbox.test.mjs",
      "tests/saudi-unsigned-document.test.cjs",
      "tests/saudi-xml-signature.test.cjs",
      "tests/zatca-simulation-identity.test.cjs",
      "tests/zatca-simulation-enrollment.test.mjs",
      "tests/market-tax-guidance.test.cjs",
      "tests/country-tax-setup-ui.test.mjs",
      "tests/merchant-brand-palettes.test.mjs",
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
    "payment-connection-postgres",
    "node",
    ["--test", "tests/payment-connection-postgres.test.mjs"],
  ],
  [
    "disposable-native-schema",
    "node",
    ["scripts/test-checkout-native-schema.mjs"],
  ],
  [
    "fiscal-sandbox-native-module",
    "node",
    ["scripts/test-checkout-native-schema.mjs"],
    { CHECKOUT_FISCAL_SANDBOX_ONLY: "true" },
  ],
  [
    "production-security-native-startup",
    "node",
    ["scripts/test-checkout-native-schema.mjs"],
    { CHECKOUT_PRODUCTION_SECURITY_ONLY: "true" },
  ],
  [
    "independent-brand-installs",
    "node",
    ["scripts/test-checkout-native-schema.mjs"],
    { CHECKOUT_INDEPENDENT_INSTALLS_ONLY: "true" },
  ],
  [
    "fresh-checkout-install",
    "node",
    ["scripts/test-checkout-native-schema.mjs"],
    { CHECKOUT_PACKAGE_INSTALL_ONLY: "true" },
  ],
  [
    "preservation-upgrade",
    "node",
    ["scripts/test-checkout-native-schema.mjs"],
    { CHECKOUT_PACKAGE_UPGRADE_ONLY: "true" },
  ],
  [
    "cold-restore-restart",
    "node",
    ["scripts/test-checkout-native-schema.mjs"],
    { CHECKOUT_RESTORE_DRILL: "true" },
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
  [
    "customer-auth-production-http",
    "node",
    ["scripts/test-customer-auth-http-runtime.mjs"],
  ],
];
for (const [id, command, args, extraEnv = {}] of suites) {
  for (const path of args.filter((arg) => /^(tests|scripts)\//.test(arg))) {
    if (!existsSync(resolve(root, path)))
      throw Error("Missing acceptance input: " + path);
  }
  const log = resolve(dir, id + ".log"),
    file = await open(log, "w", 0o600),
    start = Date.now();
  console.log(`RUN ${id}`);
  const code = await new Promise((ok) => {
    const child = spawn(command, args, {
      cwd: root,
      env: {
        ...process.env,
        NODE_OPTIONS: "--max-old-space-size=1536",
        NEXT_TELEMETRY_DISABLED: "1",
        ...extraEnv,
      },
      detached: process.platform !== "win32",
      stdio: ["ignore", file.fd, file.fd],
    });
    const stop = (signal) => {
      try {
        if (process.platform === "win32") child.kill(signal);
        else process.kill(-child.pid, signal);
      } catch (error) {
        if (error.code !== "ESRCH") throw error;
      }
    };
    const timeout = setTimeout(() => stop("SIGTERM"), 600000);
    let force;
    child.once("close", () => {
      clearTimeout(timeout);
      clearTimeout(force);
    });
    child.once("error", () => ok(-1));
    child.once("close", (code) => ok(code ?? -1));
    child.once("spawn", () => {
      force = setTimeout(() => stop("SIGKILL"), 615000);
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
