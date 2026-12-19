import { message } from "@bubbles/locale/merchant-messages";
import { MerchantCookieProbe } from "../../../components/merchant-cookie-probe";
import { redirect, notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { currentMerchant } from "../../../lib/medusa-admin";
import { MerchantSubmit } from "../../../components/merchant-submit";
// Native form POST must retain its same-origin Origin header for the login CSRF check.
// Do not send the login URL as a referrer to other origins.
export const metadata = { referrer: "same-origin" as const };
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const user = await currentMerchant();
  if (user) redirect(`/${locale}`);
  const query = await searchParams;
  const ar = locale === "ar";
  return (
    <main className="m-login">
      <div className="m-login-language"></div>
      <div className="m-panel">
        <a className="m-brand" href={`/${locale}`} dir="ltr">
          bubbles.
        </a>
        <h1>{message(locale, "m0587")}</h1>
        <p>{message(locale, "m0588")}</p>
        {query.reason === "session" && (
          <p role="status" className="m-notice">
            {message(locale, "m0589")}
          </p>
        )}
        {query.error === "cookie" && (
          <p role="alert" className="m-notice">
            {message(locale, "m0590")}
          </p>
        )}
        {query.error && query.error !== "cookie" && (
          <p role="alert" className="m-notice">
            {message(locale, "m0591")}
          </p>
        )}
        {query.signedout && (
          <p role="status" className="m-notice">
            {message(locale, "m0592")}
          </p>
        )}
        {process.env.MERCHANT_AUTH_DIAGNOSTICS === "true" && (
          <MerchantCookieProbe locale={locale} />
        )}
        <form action="/api/merchant/login" method="post">
          <input type="hidden" name="locale" value={locale} />
          <label>
            {message(locale, "m0593")}
            <input
              name="email"
              type="email"
              autoComplete="username"
              required
              maxLength={254}
              dir="ltr"
            />
          </label>
          <label>
            {message(locale, "m0594")}
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={128}
              dir="ltr"
            />
          </label>
          <label>
            {message(locale, "m0310")}
            <input
              name="mfa_code"
              type="password"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6,8}"
              maxLength={8}
              dir="ltr"
            />
          </label>
          <p>{message(locale, "m0595")}</p>
          <MerchantSubmit>{message(locale, "m0596")}</MerchantSubmit>
        </form>
        <p className="m-help">
          {process.env.MERCHANT_AUTH_EMAIL_ENABLED === "true" ? (
            <a href={`/${locale}/forgot-password`}>
              {message(locale, "m0597")}
            </a>
          ) : (
            message(locale, "recoveryUnavailable")
          )}
        </p>
      </div>
    </main>
  );
}
