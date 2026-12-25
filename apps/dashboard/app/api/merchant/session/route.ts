import { merchantPrivateHeaders } from "../../../../lib/merchant-http";
import { merchantLocale } from "@bubbles/locale/merchant";
import { NextRequest, NextResponse } from "next/server";
import { traceMerchantAuth } from "../../../../lib/merchant-auth-trace";
import { cookies } from "next/headers";
import { currentMerchant } from "../../../../lib/medusa-admin";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  const locale = merchantLocale(request.nextUrl.searchParams.get("locale"));
  // This is a separate browser request: never trust the post-login server render.
  const hasCookie = (await cookies()).has("bubbles-merchant");
  if (!hasCookie) await traceMerchantAuth("cookie-missing");
  try {
    const user = hasCookie ? await currentMerchant() : null;
    return new NextResponse(null, {
      status: 303,
      headers: {
        location: user
          ? `/${locale}`
          : `/${locale}/login?error=${hasCookie ? "auth" : "cookie"}`,
        ...merchantPrivateHeaders,
      },
    });
  } catch {
    return new NextResponse("Merchant authentication service unavailable", {
      status: 503,
      headers: merchantPrivateHeaders,
    });
  }
}
