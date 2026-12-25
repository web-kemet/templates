import {
  boundedMerchantBody,
  MerchantBodyError,
  merchantPrivateHeaders,
} from "../../../../lib/merchant-http";
import { merchantLocale } from "@bubbles/locale/merchant";
import { NextRequest, NextResponse } from "next/server";
import { authenticateMerchant } from "../../../../lib/merchant-authenticate";
import { merchantCookieOptions } from "../../../../lib/merchant-cookie";
import { traceMerchantAuth } from "../../../../lib/merchant-auth-trace";
export const runtime = "nodejs";
function redirect(path: string) {
  return new NextResponse(null, {
    status: 303,
    headers: {
      ...merchantPrivateHeaders,
      location: path,
    },
  });
}
export async function POST(request: NextRequest) {
  // Native form POST does not inherit Next server-action Origin checks.
  const origin = request.headers.get("origin");
  const host = (
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    ""
  )
    .split(",")[0]
    .trim();
  try {
    if (
      !origin ||
      new URL(origin).host !== host ||
      request.headers.get("sec-fetch-site") === "cross-site"
    )
      throw new Error("Bad origin");
  } catch {
    return new NextResponse("Forbidden", {
      status: 403,
      headers: merchantPrivateHeaders,
    });
  }
  if (
    request.headers
      .get("content-type")
      ?.split(";", 1)[0]
      .trim()
      .toLowerCase() !== "application/x-www-form-urlencoded"
  )
    return new NextResponse("Unsupported content type", {
      status: 415,
      headers: merchantPrivateHeaders,
    });
  let input: URLSearchParams;
  try {
    input = new URLSearchParams(
      (await boundedMerchantBody(request, 4096)).toString("utf8"),
    );
    if (
      [...input.keys()].some(
        (key) =>
          !["locale", "email", "password", "mfa_code"].includes(key) ||
          input.getAll(key).length !== 1,
      )
    )
      throw new MerchantBodyError(400);
  } catch (error) {
    return new NextResponse("Invalid request", {
      status: error instanceof MerchantBodyError ? error.status : 400,
      headers: merchantPrivateHeaders,
    });
  }
  const locale = merchantLocale(input.get("locale"));
  try {
    const form = new FormData();
    form.set("email", input.get("email") || "");
    form.set("password", input.get("password") || "");
    form.set("mfa_code", input.get("mfa_code") || "");
    const token = await authenticateMerchant(form);
    const policy = await merchantCookieOptions();
    const response = redirect(`/api/merchant/session?locale=${locale}`);
    response.cookies.set("bubbles-merchant", token, policy);
    await traceMerchantAuth("cookie-issued", {
      secure: policy.secure,
      sameSite: policy.sameSite,
      partitioned: policy.partitioned,
    });
    return response;
  } catch {
    return redirect(`/${locale}/login?error=auth`);
  }
}
