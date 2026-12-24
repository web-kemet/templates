#!/usr/bin/env node
import { readFile, stat } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import {
  parsePrivateConfiguration,
  validateCheckoutStaging,
} from "./lib/checkout-staging.mjs";
const root = fileURLToPath(new URL("../", import.meta.url));
const command = process.argv[2];
if (
  process.argv.length !== 3 ||
  ![
    "preflight",
    "config",
    "build",
    "verify-guards",
    "assess-upgrade",
    "upgrade-guards",
    "up",
    "install-guards",
  ].includes(command)
) {
  console.error(
    "Usage: node scripts/compose-checkout-staging.mjs preflight|config|build|verify-guards|assess-upgrade|upgrade-guards|up|install-guards",
  );
  process.exit(1);
}
try {
  const path = resolve(root, "deploy/.env");
  const info = await stat(path);
  if (
    !info.isFile() ||
    (process.platform !== "win32" && (info.mode & 0o077) !== 0)
  )
    throw Error(
      "Private deploy/.env must be a regular owner-only file (chmod 600)",
    );
  const env = parsePrivateConfiguration(await readFile(path, "utf8"));
  const issues = validateCheckoutStaging(env);
  if (issues.length)
    throw Error(`Checkout staging preflight refused: ${issues.join(", ")}`);
  if (command === "preflight") {
    console.log(
      "Checkout staging configuration passed. This is not DB/edge/provider acceptance; no process or network action performed.",
    );
    process.exit(0);
  }
  if (
    ["build", "up", "install-guards", "upgrade-guards"].includes(command) &&
    process.env.CHECKOUT_STAGING_ACTION_CONFIRM !==
      "reviewed-project-snapshot-and-edge"
  )
    throw Error(
      "Explicit reviewed-project-snapshot-and-edge action confirmation required; no action performed",
    );
  if (
    command === "upgrade-guards" &&
    process.env.CHECKOUT_STAGING_UPGRADE_CONFIRM !==
      "offline-restorable-backup-preserve-unpaid-carts-native-2.23.2"
  )
    throw Error(
      "Explicit offline backup and unpaid-cart preservation confirmation required",
    );
  const action = {
    "assess-upgrade": [
      "--profile",
      "tools",
      "run",
      "--pull",
      "never",
      "--rm",
      "--no-deps",
      "assess-checkout-upgrade",
    ],
    "upgrade-guards": [
      "--profile",
      "tools",
      "run",
      "--pull",
      "never",
      "--rm",
      "--no-deps",
      "-e",
      "CHECKOUT_STAGING_UPGRADE_CONFIRM=offline-restorable-backup-preserve-unpaid-carts-native-2.23.2",
      "upgrade-checkout-staging",
    ],
    "verify-guards": [
      "--profile",
      "tools",
      "run",
      "--pull",
      "never",
      "--rm",
      "--no-deps",
      "verify-checkout-staging",
    ],
    config: ["config", "--quiet"],
    build: ["build", "backend", "storefront", "dashboard"],
    up: [
      "up",
      "--no-build",
      "--pull",
      "never",
      "-d",
      "backend",
      "storefront",
      "dashboard",
    ],
    "install-guards": [
      "--profile",
      "tools",
      "run",
      "--pull",
      "never",
      "--rm",
      "--no-deps",
      "-e",
      "CHECKOUT_STAGING_INSTALL_CONFIRM=fresh-offline-conventional-staging-native-2.23.2",
      "install-checkout-staging",
    ],
  }[command];
  // Values come only from the reviewed file, never ambient shell payment/Compose overrides.
  const clean = Object.fromEntries(
    Object.entries(process.env).filter(([k]) =>
      [
        "PATH",
        "HOME",
        "TMPDIR",
        "DOCKER_HOST",
        "DOCKER_CONTEXT",
        "DOCKER_CONFIG",
        "SSH_AUTH_SOCK",
        "XDG_RUNTIME_DIR",
      ].includes(k),
    ),
  );
  const common = [
    "compose",
    "--project-directory",
    resolve(root, "deploy"),
    "--env-file",
    path,
    "-f",
    resolve(root, "deploy/compose.cloudpanel.yaml"),
    "-f",
    resolve(root, "deploy/compose.checkout-staging.yaml"),
  ];
  if (command === "up") {
    const check = spawnSync(
      "docker",
      [
        ...common,
        "--profile",
        "tools",
        "run",
        "--pull",
        "never",
        "--rm",
        "--no-deps",
        "verify-checkout-staging",
      ],
      { cwd: root, env: { ...clean, ...env }, stdio: "inherit" },
    );
    if (check.error) throw Error("Docker with Compose v2 is required");
    if (check.status !== 0) process.exit(check.status ?? 1);
  }
  const result = spawnSync(
    "docker",
    [
      "compose",
      "--project-directory",
      resolve(root, "deploy"),
      "--env-file",
      path,
      "-f",
      resolve(root, "deploy/compose.cloudpanel.yaml"),
      "-f",
      resolve(root, "deploy/compose.checkout-staging.yaml"),
      ...action,
    ],
    { cwd: root, env: { ...clean, ...env }, stdio: "inherit" },
  );
  if (result.error)
    throw Error(
      "Docker with Compose v2 is required; nothing installed automatically",
    );
  process.exit(result.status ?? 1);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
