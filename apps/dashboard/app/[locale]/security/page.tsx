import { MerchantPassword } from "../../../components/merchant-password";
import { message } from "@bubbles/locale/merchant-messages";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { requireMerchant, admin } from "../../../lib/medusa-admin";
import { MerchantShell } from "../../../components/merchant-shell";
import { MerchantRecovery } from "../../../components/merchant-recovery";
// Preserve same-origin POST Origin for native no-JavaScript forms; no token is in this URL.
export const metadata = {referrer:"same-origin" as const};
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const user = await requireMerchant(locale),
    ar = locale === "ar";
  let status: { email_verified: boolean } | undefined;
  if (process.env.MERCHANT_AUTH_EMAIL_ENABLED === "true") {
    try {
      status = await admin("/merchant-security");
    } catch {
      /* Unavailable is not unverified. */
    }
  }
  return (
    <MerchantShell locale={locale} active="settings">
      <h1>{message(locale, "m0825")}</h1>
      <p><a className="m-button m-outline" href={`/${locale}/agents`}>{locale === "ar" ? "اتصالات الذكاء الاصطناعي" : locale === "tr" ? "Yapay zekâ bağlantıları" : "AI connections"}</a></p>
      <MerchantPassword locale={locale} />
      <section className="m-panel">
        <h2>{message(locale, "m0826")}</h2>
        <p dir="ltr">{user.email}</p>
        <p>
          {!status
            ? message(locale, "m0827")
            : status.email_verified
              ? message(locale, "m0828")
              : message(locale, "m0829")}
        </p>
        {status && !status.email_verified && (
          <MerchantRecovery locale={locale} mode="verification-request" />
        )}
        <p>{message(locale, "m0830")}</p>
        <p>
          <a href={`/${locale}/forgot-password`}>{message(locale, "m0831")}</a>
        </p>
      </section>
    </MerchantShell>
  );
}
