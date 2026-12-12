import { NextRequest, NextResponse } from "next/server";
import { isLocale, resolveLocale } from "@bubbles/locale";
export async function proxy(request: NextRequest) {
  // Uncached: locale changes must take effect without rebuilding the installation.
  let settings: { locales: string; default_locale: string };
  try {
    const response = await fetch(
      `${process.env.MEDUSA_BACKEND_URL || "http://127.0.0.1:9000"}/store/brand-settings`,
      {
        headers: {
          "x-publishable-api-key": process.env.MEDUSA_PUBLISHABLE_KEY || "",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!response.ok) throw new Error("Settings unavailable");
    settings = (await response.json()).settings;
  } catch {
    settings = { locales: "en,ar", default_locale: "en" };
  } // Layout still reports the backend outage; never caches fallback settings.
  const enabled = settings.locales.split(",");
  const fallback = isLocale(settings.default_locale)
    ? settings.default_locale
    : "en";
  const segments = request.nextUrl.pathname.split("/");
  const explicit = isLocale(segments[1]) ? segments[1] : undefined;
  const manual = request.nextUrl.searchParams.get("lang");
  const preferred = resolveLocale(
    request.cookies.get("bubbles-locale")?.value,
    request.headers.get("accept-language"),
  );
  const systemSupported = Boolean(
    request.headers.get("accept-language")?.match(/\b(en|ar)(-|;|,|$)/i),
  );
  const desired = isLocale(manual)
    ? manual
    : explicit ||
      request.cookies.get("bubbles-locale")?.value ||
      (systemSupported ? preferred : fallback);
  const selected = enabled.includes(desired) ? desired : fallback;
  if (explicit === selected && !isLocale(manual)) {
    const headers = new Headers(request.headers);
    headers.set("x-bubbles-page-path", request.nextUrl.pathname);
    return NextResponse.next({ request: { headers } });
  }
  const url = request.nextUrl.clone();
  if (explicit) segments[1] = selected;
  else segments.splice(1, 0, selected);
  url.pathname = segments.join("/") || `/${selected}`;
  url.searchParams.delete("lang");
  const response = NextResponse.redirect(url);
  response.headers.set("Vary", "Accept-Language, Cookie");
  response.headers.set("Cache-Control", "private, no-store");
  if (isLocale(manual))
    response.cookies.set("bubbles-locale", selected, {
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      maxAge: 31536000,
    });
  return response;
}
export const config = { matcher: ["/((?!_next|api|favicon.ico|.*\\..*).*)"] };
