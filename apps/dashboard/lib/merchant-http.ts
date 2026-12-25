// Browser-facing merchant HTTP boundaries. Native authorization is still required upstream.
export const merchantPrivateHeaders = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Robots-Tag": "noindex, nofollow",
};
export class MerchantBodyError extends Error {
  constructor(public status: 400 | 413) {
    super("Invalid request body");
  }
}
/** Stop accumulating at the byte bound, including absent or understated Content-Length. */
export async function boundedMerchantBody(
  request: Pick<Request, "body" | "headers">,
  max: number,
) {
  const length = request.headers.get("content-length");
  if (
    length !== null &&
    (!/^[0-9]+$/.test(length) ||
      !Number.isSafeInteger(Number(length)) ||
      Number(length) > max)
  ) {
    await request.body?.cancel().catch(() => {});
    throw new MerchantBodyError(
      /^[0-9]+$/.test(length) && Number(length) > max ? 413 : 400,
    );
  }
  const reader = request.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((size += value.byteLength) > max) throw new MerchantBodyError(413);
      chunks.push(value);
    }
    return Buffer.concat(chunks);
  } catch (error) {
    if (error instanceof MerchantBodyError) throw error;
    throw new MerchantBodyError(400);
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
export function merchantFileType(response: Response, format: "csv" | "xlsx") {
  return (
    response.headers
      .get("content-type")
      ?.split(";", 1)[0]
      .trim()
      .toLowerCase() ===
    (format === "csv"
      ? "text/csv"
      : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
  );
}
/** Pin the configured public origin when supplied. Fallback requires a trusted edge to replace forwarded headers. */
export function merchantBrowserOrigin(
  request: Request,
  configuredOrigin?: string,
) {
  try {
    if (request.headers.get("sec-fetch-site") === "cross-site") return false;
    const origin = request.headers.get("origin");
    if (!origin) return false;
    const parsed = new URL(origin);
    if (
      !["https:", "http:"].includes(parsed.protocol) ||
      parsed.origin !== origin
    )
      return false;
    if (configuredOrigin)
      return (
        new URL(configuredOrigin).origin === configuredOrigin &&
        configuredOrigin === origin
      );
    const host =
      request.headers.get("x-forwarded-host") ||
      request.headers.get("host") ||
      new URL(request.url).host;
    const proto =
      request.headers.get("x-forwarded-proto") ||
      new URL(request.url).protocol.slice(0, -1);
    if (!host || /[,\s/@?#\\]/.test(host) || !["http", "https"].includes(proto))
      return false;
    return origin === `${proto}://${host}`;
  } catch {
    return false;
  }
}
