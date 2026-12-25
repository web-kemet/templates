import {
  boundedMerchantBody,
  MerchantBodyError,
  merchantBrowserOrigin,
  merchantPrivateHeaders,
} from "../../../../../lib/merchant-http";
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
    headers: merchantPrivateHeaders,
  });
}
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ action: string }> },
) {
  const { action } = await context.params;
  if (!Object.hasOwn(paths, action)) return reply({ code: "not_found" }, 404);
  const secret = process.env.MERCHANT_AUTH_BRIDGE_SECRET || "";
  if (
    process.env.MERCHANT_AUTH_EMAIL_ENABLED !== "true" ||
    secret.length < 32 ||
    !process.env.MERCHANT_DASHBOARD_ORIGIN
  )
    return reply({ code: "unavailable" }, 503);
  if (!merchantBrowserOrigin(req, process.env.MERCHANT_DASHBOARD_ORIGIN))
    return reply({ code: "forbidden" }, 403);
  if (
    req.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !==
    "application/json"
  )
    return reply({ code: "invalid_request" }, 415);
  try {
    const b = JSON.parse(
      (await boundedMerchantBody(req, 6144)).toString("utf8"),
    ) as Record<string, unknown>;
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
  } catch (error) {
    return reply(
      { code: "request_unavailable" },
      error instanceof MerchantBodyError ? error.status : 400,
    );
  }
}
