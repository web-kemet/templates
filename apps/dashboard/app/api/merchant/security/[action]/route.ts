import { merchantLocale } from "@bubbles/locale/merchant";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
export const runtime = "nodejs";
const paths: Record<string, string> = {
  "reset-request": "/integrations/merchant-auth/reset/request",
  "reset-confirm": "/integrations/merchant-auth/reset/confirm",
  "verification-request": "/admin/merchant-security",
  "verification-confirm": "/integrations/merchant-auth/verification/confirm",
};
function reply(body: unknown, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ action: string }> },
) {
  const { action } = await context.params;
  if (!paths[action]) return reply({ code: "not_found" }, 404);
  const secret = process.env.MERCHANT_AUTH_BRIDGE_SECRET || "";
  if (
    process.env.MERCHANT_AUTH_EMAIL_ENABLED !== "true" ||
    secret.length < 32 ||
    !process.env.MERCHANT_DASHBOARD_ORIGIN
  )
    return reply({ code: "unavailable" }, 503);
  if (
    req.headers.get("origin") !== process.env.MERCHANT_DASHBOARD_ORIGIN ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return reply({ code: "forbidden" }, 403);
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return reply({ code: "invalid_request" }, 415);
  if (Number(req.headers.get("content-length") || 0) > 6144)
    return reply({ code: "invalid_request" }, 413);
  try {
    // Enforce a bound even when transfer is chunked or Content-Length is absent.
    const reader = req.body?.getReader();
    if (!reader) throw Error();
    const chunks: Uint8Array[] = [];
    let length = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.length;
        if (length > 6144) {
          await reader.cancel();
          return reply({ code: "invalid_request" }, 413);
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    const b = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<
      string,
      unknown
    >;
    if (!b || typeof b !== "object" || Array.isArray(b)) throw Error();
    const fields =
      action === "reset-request"
        ? ["email", "locale"]
        : action === "reset-confirm"
          ? ["token", "password"]
          : action === "verification-request"
            ? ["locale"]
            : ["token"];
    if (Object.keys(b).some((k) => !fields.includes(k))) throw Error();
    let authorization: string | undefined;
    let payload: Record<string, unknown>;
    if (action === "reset-request") {
      if (
        typeof b.email !== "string" ||
        b.email.length > 254 ||
        !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(b.email)
      )
        throw Error();
      payload = {
        email: b.email.trim().toLowerCase(),
        locale: merchantLocale(b.locale),
      };
    } else if (action === "verification-request") {
      const token = (await cookies()).get("bubbles-merchant")?.value;
      if (!token) return reply({ code: "sign_in_required" }, 401);
      authorization = `Bearer ${token}`;
      payload = { locale: merchantLocale(b.locale) };
    } else {
      if (
        typeof b.token !== "string" ||
        !b.token ||
        b.token.length > 4096 ||
        /[\r\n\s]/.test(b.token)
      )
        throw Error();
      if (action === "reset-confirm") {
        if (
          typeof b.password !== "string" ||
          b.password.length < 16 ||
          b.password.length > 128
        )
          throw Error();
        authorization = `Bearer ${b.token}`;
        payload = { password: b.password };
      } else payload = { token: b.token };
    }
    const upstream = await fetch(
      `${process.env.MEDUSA_BACKEND_URL || "http://127.0.0.1:9000"}${paths[action]}`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-merchant-auth-bridge": secret,
          ...(authorization ? { authorization } : {}),
        },
        body: JSON.stringify(payload),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(20000),
      },
    );
    await upstream.body?.cancel();
    if (!upstream.ok)
      return reply({ code: "unavailable_invalid_or_expired" }, 400);
    const response = reply(
      { success: true },
      action.endsWith("request") ? 202 : 200,
    );
    if (action === "reset-confirm") response.cookies.delete("bubbles-merchant");
    return response;
  } catch {
    return reply({ code: "request_unavailable" }, 400);
  }
}
