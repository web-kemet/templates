/** Narrow API-key-only read probe. No provider SDK, login credentials, writes, retries or configurable hosts. */
export const merchantReadOutcomes = [
  "merchant_read_confirmed",
  "merchant_read_rejected",
  "merchant_read_unavailable",
  "merchant_read_invalid_response",
] as const;
export type MerchantReadOutcome = (typeof merchantReadOutcomes)[number];
export async function probeMerchantRead(
  apiKey: string,
  transport: typeof fetch = fetch,
): Promise<MerchantReadOutcome> {
  if (!/^[A-Za-z0-9_-]{16,256}$/.test(apiKey))
    throw Error("Invalid probe configuration");
  try {
    const response = await transport(
      "https://api.nowpayments.io/v1/merchant/coins",
      {
        method: "GET",
        headers: { accept: "application/json", "x-api-key": apiKey },
        redirect: "error",
        cache: "no-store",
        credentials: "omit",
        signal: AbortSignal.timeout(10000),
      },
    );
    if (response.status !== 200) {
      await response.body?.cancel();
      return response.status === 401 || response.status === 403
        ? "merchant_read_rejected"
        : "merchant_read_unavailable";
    }
    if (
      !/^application\/json(?:\s*;|$)/i.test(
        response.headers.get("content-type") || "",
      ) ||
      !response.body
    ) {
      await response.body?.cancel();
      return "merchant_read_invalid_response";
    }
    const reader = response.body.getReader();
    const parts: Uint8Array[] = [];
    let bytes = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > 65536) {
          await reader.cancel();
          return "merchant_read_invalid_response";
        }
        parts.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    let data: unknown;
    try {
      data = JSON.parse(Buffer.concat(parts).toString("utf8"));
    } catch {
      return "merchant_read_invalid_response";
    }
    const currencies = Array.isArray(data)
      ? data
      : data && typeof data === "object" && "currencies" in data
        ? data.currencies
        : undefined;
    if (
      !Array.isArray(currencies) ||
      currencies.length > 2000 ||
      currencies.some((item) => {
        const code =
          typeof item === "string"
            ? item
            : item && typeof item === "object"
              ? item.code
              : undefined;
        return typeof code !== "string" || !/^[a-z0-9_]{1,40}$/i.test(code);
      })
    )
      return "merchant_read_invalid_response";
    // Empty merchant list is valid read access, NOT payment readiness or asset approval.
    return "merchant_read_confirmed";
  } catch {
    return "merchant_read_unavailable";
  } // Never propagate provider bodies/errors or request metadata.
}
