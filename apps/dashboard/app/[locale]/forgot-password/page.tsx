import { message } from "@bubbles/locale/merchant-messages";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { MerchantRecovery } from "../../../components/merchant-recovery";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return (
    <main className="m-login">
      <section className="m-panel">
        <h1>{message(locale, "m0581")}</h1>
        <MerchantRecovery
          locale={locale}
          mode="reset-request"
          enabled={process.env.MERCHANT_AUTH_EMAIL_ENABLED === "true"}
        />
        <p>
          <a href={`/${locale}/login`}>{message(locale, "m0582")}</a>
        </p>
        <p>
          <a href={`/${locale}/forgot-password`}>{message(locale, "m0583")}</a>
        </p>
      </section>
    </main>
  );
}
