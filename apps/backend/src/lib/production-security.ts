/** Runtime-only admission, not provider acceptance or a deployment action. Never return secret values. */
export function productionSecurityIssues(
  env: NodeJS.ProcessEnv = process.env,
): string[] {
  if (env.NODE_ENV !== "production") return [];
  const issues: string[] = [];
  for (const flag of [
    "AUTH_RATE_LIMIT_ENABLED",
    "MERCHANT_AUTH_SECURITY_ENABLED",
    "CUSTOMER_AUTH_SECURITY_ENABLED",
  ])
    if (env[flag] !== "true") issues.push(flag);
  const secrets = [
    "JWT_SECRET",
    "COOKIE_SECRET",
    "AUTH_RATE_LIMIT_SECRET",
    "MERCHANT_AUTH_BRIDGE_SECRET",
    "CUSTOMER_AUTH_BRIDGE_SECRET",
  ];
  for (const name of secrets) {
    const value = env[name] || "";
    if (
      !/^[A-Za-z0-9_-]{32,256}$/.test(value) ||
      /placeholder|change.?me|compile|example/i.test(value) ||
      new Set(value).size < 8
    )
      issues.push(name);
  }
  if (!/^[a-fA-F0-9]{64}$/.test(env.AUTH_RATE_LIMIT_SECRET || ""))
    issues.push("AUTH_RATE_LIMIT_SECRET");
  for (let i = 0; i < secrets.length; i++)
    for (let j = i + 1; j < secrets.length; j++)
      if (env[secrets[i]] && env[secrets[i]] === env[secrets[j]])
        issues.push(secrets[i], secrets[j]);
  for (const name of [
    "MERCHANT_DASHBOARD_ORIGIN",
    "CUSTOMER_STOREFRONT_ORIGIN",
  ]) {
    try {
      const value = env[name] || "",
        url = new URL(value);
      if (
        url.origin !== value ||
        url.protocol !== "https:" ||
        url.username ||
        url.password ||
        !url.hostname.includes(".") ||
        /^[0-9.]+$/.test(url.hostname) ||
        url.hostname.includes(":") ||
        /(^|\.)(localhost|invalid|test|example)(\.|$)/i.test(url.hostname)
      )
        throw Error();
    } catch {
      issues.push(name);
    }
  }
  for (const [name, protocols] of [
    ["DATABASE_URL", ["postgres:", "postgresql:"]],
    ["REDIS_URL", ["redis:", "rediss:"]],
  ] as const) {
    try {
      const value = env[name] || "",
        url = new URL(value);
      if (
        !(protocols as readonly string[]).includes(url.protocol) ||
        !url.hostname ||
        !url.password ||
        /[\r\n]/.test(value)
      )
        throw Error();
    } catch {
      issues.push(name);
    }
  }
  // Mail can be deliberately paused without disabling session fences/reset guards.
  for (const flag of [
    "MERCHANT_AUTH_EMAIL_ENABLED",
    "CUSTOMER_AUTH_EMAIL_ENABLED",
  ])
    if (env[flag] !== undefined && !["true", "false"].includes(env[flag]!))
      issues.push(flag);
  return [...new Set(issues)].sort();
}
export function assertProductionSecurity(
  env: NodeJS.ProcessEnv = process.env,
): void {
  const issues = productionSecurityIssues(env);
  if (issues.length)
    throw Error(
      "Unsafe production runtime configuration: " +
        issues.join(", ") +
        ". Security must stay enabled even when email is paused. No secret values are included.",
    );
}
