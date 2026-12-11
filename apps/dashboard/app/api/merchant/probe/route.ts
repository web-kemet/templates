import { NextRequest, NextResponse } from "next/server";
import { merchantCookieOptions } from "../../../../lib/merchant-cookie";
export async function POST(request: NextRequest) {
  if (process.env.MERCHANT_AUTH_DIAGNOSTICS !== "true")
    return new NextResponse(null, { status: 404 });
  const host = (
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    ""
  )
    .split(",")[0]
    .trim();
  try {
    if (
      new URL(request.headers.get("origin") || "").host !== host ||
      request.headers.get("sec-fetch-site") === "cross-site"
    )
      throw new Error();
  } catch {
    return new NextResponse(null, { status: 403 });
  }
  if (Number(request.headers.get("content-length") || 0) > 512)
    return new NextResponse(null, { status: 413 });
  const body = await request.text();
  if (body.length > 512) return new NextResponse(null, { status: 413 });
  let input: { phase?: string; browserReadable?: boolean };
  try {
    input = JSON.parse(body);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  const policy = await merchantCookieOptions();
  const result = {
    browserReadable: input.browserReadable === true,
    jsCookieReturned: request.cookies.get("_bubbles_probe_js")?.value === "1",
    httpCookieReturned:
      request.cookies.get("_bubbles_probe_http")?.value === "1",
  };
  if (input.phase === "report")
    console.info("[merchant-cookie-probe]", JSON.stringify(result));
  const response = NextResponse.json(result, {
    headers: { "cache-control": "private, no-store" },
  });
  response.cookies.set(
    "_bubbles_probe_http",
    input.phase === "issue" ? "1" : "",
    { ...policy, maxAge: input.phase === "issue" ? 60 : 0 },
  );
  return response;
}
