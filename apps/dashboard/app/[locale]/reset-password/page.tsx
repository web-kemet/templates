import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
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
        <h1>
          {locale === "ar" ? "تعيين كلمة مرور جديدة" : "Choose a new password"}
        </h1>
        <MerchantRecovery
          locale={locale}
          mode="reset-confirm"
          enabled={process.env.MERCHANT_AUTH_EMAIL_ENABLED === "true"}
        />
        <p>
          <a href={`/${locale}/login`}>
            {locale === "ar" ? "تسجيل الدخول" : "Back to sign in"}
          </a>
        </p>
        <p>
          <a href={`/${locale}/forgot-password`}>
            {locale === "ar" ? "طلب رابط جديد" : "Request a new link"}
          </a>
        </p>
      </section>
    </main>
  );
}
