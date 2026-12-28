import { randomBytes } from "node:crypto";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../../lib/medusa-admin";
import {
  parseFiscalSetup,
  type FiscalSetup,
} from "../../../../lib/saudi-fiscal-state";
import { MerchantShell } from "../../../../components/merchant-shell";
import { MerchantSaudiOnboarding } from "../../../../components/merchant-saudi-onboarding";
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const t = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  let initial: FiscalSetup | undefined;
  try {
    initial = parseFiscalSetup(await admin("/saudi-fiscal-onboarding"));
  } catch {}
  return (
    <MerchantShell locale={locale} active="settings">
      <h1>
        {t(
          "Saudi e-invoicing setup",
          "إعداد الفوترة الإلكترونية السعودية",
          "Suudi Arabistan e-fatura kurulumu",
        )}
      </h1>
      <p>
        <a href={`/${locale}/settings`}>
          {t("Back to settings", "العودة إلى الإعدادات", "Ayarlara dön")}
        </a>
      </p>
      <p>
        <a href={`/${locale}/settings/invoicing/production`}>
          {t("Production invoicing", "الفوترة الفعلية", "Gerçek faturalama")}
        </a>
      </p>
      {initial ? (
        <MerchantSaudiOnboarding
          locale={locale}
          initial={initial}
          commandKey={randomBytes(16).toString("hex")}
        />
      ) : (
        <section className="m-panel" role="alert">
          <h2>
            {t(
              "E-invoicing setup unavailable",
              "إعداد الفوترة غير متاح",
              "E-fatura kurulumu kullanılamıyor",
            )}
          </h2>
          <p>
            {t(
              "Your installation operator must enable Saudi fiscal setup and configure encrypted credential storage for the owner account. No enrollment or invoice has been submitted.",
              "يجب على مسؤول التثبيت تفعيل إعداد الفوترة السعودية وتهيئة التخزين المشفّر لحساب المالك. لم يُرسل أي طلب تسجيل أو فاتورة.",
              "Kurulum yöneticiniz Suudi Arabistan mali kurulumunu etkinleştirmeli ve sahip hesabı için şifreli kimlik bilgisi depolamasını yapılandırmalıdır. Kayıt isteği veya fatura gönderilmedi.",
            )}
          </p>
          <a href={`/${locale}/settings/invoicing`}>
            {t("Reload setup", "إعادة تحميل الإعداد", "Kurulumu yeniden yükle")}
          </a>
        </section>
      )}
    </MerchantShell>
  );
}
