// Narrow private HTTP boundaries for existing customer recovery/status routes.
export const customerAuthHeaders = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Robots-Tag": "noindex, nofollow",
};
export class CustomerAuthBodyError extends Error {
  constructor(public status: 400 | 413) {
    super("Invalid request");
  }
}
export async function boundedAuthBytes(
  source: Pick<Request, "headers" | "body">,
  limit: number,
) {
  const declared = source.headers.get("content-length");
  if (
    declared !== null &&
    (!/^\d+$/.test(declared) ||
      !Number.isSafeInteger(Number(declared)) ||
      Number(declared) > limit)
  ) {
    await source.body?.cancel().catch(() => {});
    throw new CustomerAuthBodyError(
      /^\d+$/.test(declared) && Number(declared) > limit ? 413 : 400,
    );
  }
  const reader = source.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((size += value.byteLength) > limit)
        throw new CustomerAuthBodyError(413);
      chunks.push(value);
    }
    return Buffer.concat(chunks);
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
export function customerAuthOrigin(request: Request, configured: string) {
  try {
    const origin = new URL(configured);
    return (
      ["https:", "http:"].includes(origin.protocol) &&
      origin.origin === configured &&
      request.headers.get("origin") === configured &&
      request.headers.get("sec-fetch-site") !== "cross-site"
    );
  } catch {
    return false;
  }
}
export function customerAuthJson(source: Pick<Request, "headers">) {
  return (
    source.headers
      .get("content-type")
      ?.split(";", 1)[0]
      .trim()
      .toLowerCase() === "application/json"
  );
}
export function customerRecoveryPayload(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw Error("Invalid request");
  const body = raw as Record<string, unknown>;
  const fields: Record<string, string[]> = {
    "reset-request": ["operation", "locale", "email"],
    "reset-confirm": ["operation", "locale", "token", "password"],
    "verify-request": ["operation", "locale"],
    "verify-confirm": ["operation", "locale", "token"],
  };
  if (
    typeof body.operation !== "string" ||
    !Object.hasOwn(fields, body.operation) ||
    Object.keys(body).some(
      (key) => !fields[body.operation as string].includes(key),
    ) ||
    (body.locale !== undefined &&
      (typeof body.locale !== "string" || !["en", "ar"].includes(body.locale)))
  )
    throw Error("Invalid request");
  if (
    body.operation === "reset-request" &&
    (typeof body.email !== "string" ||
      body.email.length > 254 ||
      !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(body.email))
  )
    throw Error("Invalid request");
  if (
    body.operation.endsWith("confirm") &&
    (typeof body.token !== "string" ||
      !body.token ||
      body.token.length > 4096 ||
      /\s/.test(body.token))
  )
    throw Error("Invalid request");
  if (
    body.operation === "reset-confirm" &&
    (typeof body.password !== "string" ||
      body.password.length < 12 ||
      body.password.length > 128)
  )
    throw Error("Invalid request");
  return { ...body };
}
