import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../../lib/medusa-admin";
import { parseEmailSettings } from "../../../../lib/customer-email-settings-state";
import { MerchantShell } from "../../../../components/merchant-shell";
import { MerchantCustomerEmail } from "../../../../components/merchant-customer-email";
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
  let settings;
  try {
    settings = parseEmailSettings(await admin("/customer-email-settings"));
  } catch {}
  return (
    <MerchantShell locale={locale} active="settings">
      <h1>{t("Customer email", "بريد العملاء", "Müşteri e-postası")}</h1>
      <a href={`/${locale}/settings`}>
        {t("Back to settings", "العودة إلى الإعدادات", "Ayarlara dön")}
      </a>
      {settings ? (
        <MerchantCustomerEmail locale={locale} initial={settings} />
      ) : (
        <section role="alert">
          <p>
            {t(
              "Email settings could not be loaded. No changes can be made until the saved status is available.",
              "تعذر تحميل إعدادات البريد. لا يمكن إجراء تغييرات حتى تتوفر الحالة المحفوظة.",
              "E-posta ayarları yüklenemedi. Kayıtlı durum kullanılabilir olana kadar değişiklik yapılamaz.",
            )}
          </p>
          <a href={`/${locale}/settings/email`}>
            {t("Try again", "حاول مجدداً", "Yeniden dene")}
          </a>
        </section>
      )}
    </MerchantShell>
  );
}
