import { NextRequest, NextResponse } from "next/server";
import { isLocale, resolveLocale } from "./index";

export function localeProxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  const segments = url.pathname.split("/");
  const explicit = isLocale(segments[1]) ? segments[1] : undefined;
  const manual = url.searchParams.get("lang");
  if (isLocale(manual)) {
    if (explicit) segments[1] = manual;
    else segments.splice(1, 0, manual);
    url.pathname = segments.join("/") || `/${manual}`;
    url.searchParams.delete("lang");
    const response = NextResponse.redirect(url);
    response.cookies.set("bubbles-locale", manual, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      maxAge: 31536000,
    });
    return response;
  }
  if (explicit) {
    const requestHeaders = new Headers(request.headers);
    // Overwrite any client-supplied value with the actual path for route-aware metadata.
    requestHeaders.set("x-bubbles-page-path", request.nextUrl.pathname);
    return NextResponse.next({ request: { headers: requestHeaders } });
  }
  const locale = resolveLocale(
    request.cookies.get("bubbles-locale")?.value,
    request.headers.get("accept-language"),
  );
  url.pathname = `/${locale}${url.pathname}`;
  const response = NextResponse.redirect(url);
  response.headers.set("Vary", "Accept-Language, Cookie");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
