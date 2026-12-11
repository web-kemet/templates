import "server-only";
import { headers, cookies } from "next/headers";
export async function traceMerchantAuth(
  outcome:
    | "cookie-issued"
    | "authenticated"
    | "cookie-missing"
    | "backend-unauthorized",
  policy?: { secure: boolean; sameSite: string; partitioned: boolean },
) {
  if (process.env.MERCHANT_AUTH_DIAGNOSTICS !== "true") return;
  const h = await headers();
  const jar = await cookies();
  // No passwords, tokens, email addresses, query strings or full Cookie headers.
  console.info(
    "[merchant-auth]",
    JSON.stringify({
      outcome,
      host: h.get("host"),
      forwardedHost: h.get("x-forwarded-host"),
      forwardedProto: h.get("x-forwarded-proto"),
      fetchSite: h.get("sec-fetch-site"),
      fetchDest: h.get("sec-fetch-dest"),
      merchantCookieCount: jar.getAll("bubbles-merchant").length,
      ...(policy ? { issuedPolicy: policy } : {}),
    }),
  );
}
