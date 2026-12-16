/** Browser-origin boundary for secret-setting writes. Not a replacement for native bearer auth. */
export function connectionDashboardOrigin(
  env: NodeJS.ProcessEnv = process.env,
) {
  try {
    const value = env.MERCHANT_DASHBOARD_ORIGIN || "",
      origin = new URL(value);
    if (
      origin.protocol !== "https:" ||
      origin.origin !== value ||
      origin.username ||
      origin.password ||
      origin.search ||
      origin.hash ||
      origin.pathname !== "/"
    )
      throw Error();
    return value;
  } catch {
    throw Error("Gateway dashboard origin unavailable");
  }
}
type Headers = Record<string, string | string[] | undefined>;
export function assertConnectionWriteRequest(
  headers: Headers,
  env: NodeJS.ProcessEnv = process.env,
) {
  const allowed = connectionDashboardOrigin(env);
  const origin = headers.origin,
    site = headers["sec-fetch-site"],
    contentType = headers["content-type"];
  if (
    typeof contentType !== "string" ||
    !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(contentType) ||
    typeof headers.authorization !== "string" ||
    !/^Bearer\s+\S+$/i.test(headers.authorization)
  )
    throw Error("Gateway write forbidden");
  if (origin === undefined) {
    // Next server-side fetch has no browser Origin/Sec-Fetch-Site. Never use Host,
    // Forwarded, Referer, or CORS response headers as authorization for this exception.
    if (site !== undefined) throw Error("Gateway write forbidden");
    return;
  }
  if (
    typeof origin !== "string" ||
    origin !== allowed ||
    (site !== undefined &&
      !["same-origin", "same-site", "none"].includes(String(site))) ||
    Array.isArray(site)
  )
    throw Error("Gateway write forbidden");
}
