import { nowpaymentsFiatPrecision } from "./fiat-precision";
/** Pure, redacted installation audit. No network/database calls or secret fingerprints. */
export const checkoutCoordinationReleaseAccepted: boolean = false;
export const nowpaymentsSecretFields = [
  "NOWPAYMENTS_API_KEY",
  "NOWPAYMENTS_IPN_SECRET",
  "NOWPAYMENTS_BINDING_SECRET",
  "NOWPAYMENTS_CHECKOUT_BRIDGE_SECRET",
] as const;
export const nowpaymentsConfigurationFields = [
  "NOWPAYMENTS_ACCOUNT_HASH",
  "NOWPAYMENTS_IPN_URL",
  "NOWPAYMENTS_SUCCESS_URL",
  "NOWPAYMENTS_CANCEL_URL",
  "NOWPAYMENTS_PAY_CURRENCY",
  "NOWPAYMENTS_FIAT_CURRENCIES",
  "NOWPAYMENTS_PROVIDER_ID",
  "NOWPAYMENTS_APPROVED_SHIPPING_COUNTRIES",
  "REDIS_URL",
] as const;
const flags = [
  "NOWPAYMENTS_IPN_INBOX_ENABLED",
  "NOWPAYMENTS_RECONCILIATION_ENABLED",
  "NOWPAYMENTS_RECOVERY_ENABLED",
  "NOWPAYMENTS_CHECKOUT_COORDINATION_ENABLED",
  "CHECKOUT_MAINTENANCE_ENABLED",
  "CHECKOUT_BARRIER_RETENTION_APPROVED",
] as const;
export function nowpaymentsConfigurationAudit(
  env: NodeJS.ProcessEnv = process.env,
) {
  const issues: { code: string; field?: string }[] = [];
  const present = (name: string) => Boolean(env[name]?.trim());
  for (const field of [
    ...nowpaymentsSecretFields,
    ...nowpaymentsConfigurationFields,
  ])
    if (!present(field)) issues.push({ code: "missing", field });
  for (const field of flags)
    if (
      env[field] !== undefined &&
      env[field] !== "" &&
      !["true", "false"].includes(env[field]!)
    )
      issues.push({ code: "invalid_boolean", field });
  if (
    Object.keys(env).some(
      (k) => k.startsWith("NEXT_PUBLIC_NOWPAYMENTS_") && env[k],
    )
  )
    issues.push({ code: "public_payment_configuration" });
  if (
    present("NOWPAYMENTS_API_KEY") &&
    !/^[A-Za-z0-9_-]{16,256}$/.test(env.NOWPAYMENTS_API_KEY!)
  )
    issues.push({
      code: "invalid_api_key_format",
      field: "NOWPAYMENTS_API_KEY",
    });
  if (present("REDIS_URL")) {
    try {
      const url = new URL(env.REDIS_URL!);
      if (!["redis:", "rediss:"].includes(url.protocol) || !url.hostname)
        throw Error();
    } catch {
      issues.push({ code: "invalid_redis_destination", field: "REDIS_URL" });
    }
  }
  const secrets = nowpaymentsSecretFields
    .map((k) => env[k]?.trim())
    .filter(Boolean);
  if (new Set(secrets).size !== secrets.length)
    issues.push({ code: "secrets_not_independent" });
  for (const field of nowpaymentsSecretFields.filter(
    (k) => k !== "NOWPAYMENTS_API_KEY",
  ))
    if (present(field) && env[field]!.trim().length < 32)
      issues.push({ code: "secret_too_short", field });
  if (
    present("NOWPAYMENTS_ACCOUNT_HASH") &&
    !/^[a-f0-9]{64}$/.test(env.NOWPAYMENTS_ACCOUNT_HASH!)
  )
    issues.push({
      code: "invalid_account_namespace",
      field: "NOWPAYMENTS_ACCOUNT_HASH",
    });
  if (
    present("NOWPAYMENTS_PROVIDER_ID") &&
    !/^pp_nowpayments_[A-Za-z0-9_-]+$/.test(env.NOWPAYMENTS_PROVIDER_ID!)
  )
    issues.push({
      code: "invalid_provider_identity",
      field: "NOWPAYMENTS_PROVIDER_ID",
    });
  if (
    present("NOWPAYMENTS_PAY_CURRENCY") &&
    !/^[a-z0-9_]{1,40}$/.test(env.NOWPAYMENTS_PAY_CURRENCY!)
  )
    issues.push({
      code: "invalid_asset_ticker",
      field: "NOWPAYMENTS_PAY_CURRENCY",
    });
  for (const field of [
    "NOWPAYMENTS_FIAT_CURRENCIES",
    "NOWPAYMENTS_APPROVED_SHIPPING_COUNTRIES",
  ] as const) {
    if (!present(field)) continue;
    const values = env[field]!.split(",").map((v) => v.trim());
    const pattern =
      field === "NOWPAYMENTS_FIAT_CURRENCIES" ? /^[a-z]{3}$/ : /^[a-z]{2}$/;
    if (
      values.some((v) => !pattern.test(v)) ||
      new Set(values).size !== values.length
    )
      issues.push({ code: "invalid_allowlist", field });
    if (
      field === "NOWPAYMENTS_FIAT_CURRENCIES" &&
      values.some(
        (v) =>
          !Object.prototype.hasOwnProperty.call(nowpaymentsFiatPrecision, v),
      )
    )
      issues.push({ code: "unsupported_fiat_precision", field });
    if (
      field === "NOWPAYMENTS_APPROVED_SHIPPING_COUNTRIES" &&
      values.includes("tr")
    )
      issues.push({ code: "blocked_shipping_country", field });
  }
  for (const field of [
    "NOWPAYMENTS_IPN_URL",
    "NOWPAYMENTS_SUCCESS_URL",
    "NOWPAYMENTS_CANCEL_URL",
  ] as const) {
    if (!present(field)) continue;
    try {
      const url = new URL(env[field]!);
      if (
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        (field === "NOWPAYMENTS_IPN_URL"
          ? url.pathname !== "/integrations/nowpayments/ipn"
          : !/^\/(en|ar)\/payment-return$/.test(url.pathname))
      )
        throw Error();
    } catch {
      issues.push({ code: "invalid_fixed_destination", field });
    }
  }
  if (
    env.NOWPAYMENTS_CHECKOUT_COORDINATION_ENABLED === "true" &&
    !checkoutCoordinationReleaseAccepted
  )
    issues.push({ code: "source_release_gate_closed" });
  return {
    read_only: true,
    activation_allowed: false,
    source_release_gate_open: checkoutCoordinationReleaseAccepted,
    verification: "pending",
    flags: flags.map((name) => ({ name, requested: env[name] === "true" })),
    configuration: nowpaymentsConfigurationFields.map((name) => ({
      name,
      present: present(name),
    })),
    issues,
  };
}
/** Fail early rather than silently imply an env flag activates this unaccepted release. */
export function assertNowpaymentsReleaseConfiguration(
  env: NodeJS.ProcessEnv = process.env,
) {
  const issues = nowpaymentsConfigurationAudit(env).issues;
  if (
    issues.some(
      (i) =>
        i.code === "public_payment_configuration" ||
        i.code === "invalid_boolean" ||
        i.code === "source_release_gate_closed",
    )
  )
    throw Error(
      "NOWPayments activation flags are invalid or blocked by the source release gate",
    );
}
