import { RefreshSetupStatus } from "../../../components/refresh-setup-status";
import { setupStatus } from "../../../lib/setup-status";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { MerchantShell } from "../../../components/merchant-shell";
import { admin, requireMerchant } from "../../../lib/medusa-admin";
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
  let states = setupStatus(undefined);
  let unavailable = false;
  try {
    states = setupStatus(await admin<unknown>("/installation-setup"));
  } catch {
    unavailable = true;
  }
  unavailable ||= Object.values(states).some(
    (state) => state === "unavailable",
  );
  const configured = Object.values(states).filter(
    (state) => state === "configured",
  ).length;
  const entries = [
    {
      id: "branding",
      path: "settings",
      title: t("Store identity", "هوية المتجر", "Mağaza kimliği"),
      detail: t(
        "Set your brand, contact email, logo and storefront languages.",
        "اضبط العلامة والبريد والشعار ولغات المتجر.",
        "Marka, iletişim e-postası, logo ve mağaza dillerini ayarlayın.",
      ),
    },
    {
      id: "commerce",
      path: "commerce",
      title: t(
        "Market, currency and tax",
        "السوق والعملة والضريبة",
        "Pazar, para birimi ve vergi",
      ),
      detail: t(
        "Choose your country to see suggested tax settings and local invoice requirements. Review applicability and inclusive/exclusive pricing; US sales tax needs state/local setup.",
        "اختر دولتك لعرض إعدادات الضرائب المقترحة ومتطلبات الفواتير المحلية. راجع انطباق الضريبة والتسعير الشامل أو غير الشامل؛ تتطلب ضريبة المبيعات الأمريكية إعداداً محلياً.",
        "Önerilen vergi ayarlarını ve yerel fatura gerekliliklerini görmek için ülkenizi seçin. Verginin uygulanabilirliğini ve dahil/hariç fiyatlandırmayı inceleyin; ABD satış vergisi eyalet/yerel kurulum gerektirir.",
      ),
    },
    {
      id: "shipping",
      path: "shipping",
      title: t(
        "Single shipping point",
        "نقطة شحن واحدة",
        "Tek gönderim noktası",
      ),
      detail: t(
        "Configure the shipping profile, service area and actual rates. Test an eligible and an unsupported address.",
        "اضبط ملف الشحن ونطاق الخدمة والأسعار الفعلية. اختبر عنواناً مدعوماً وآخر غير مدعوم.",
        "Gönderim profilini, hizmet alanını ve gerçek ücretleri ayarlayın. Desteklenen ve desteklenmeyen adresleri test edin.",
      ),
    },
    {
      id: "catalog",
      path: "products",
      title: t(
        "First published product",
        "أول منتج منشور",
        "İlk yayımlanan ürün",
      ),
      detail: t(
        "Add real images, variant prices and stock at the shipping point. Publication alone does not prove checkout readiness.",
        "أضف الصور والأسعار والمخزون. النشر وحده لا يثبت جاهزية الدفع.",
        "Gerçek görselleri, varyant fiyatlarını ve stoğu ekleyin. Yayımlama tek başına ödeme hazırlığını kanıtlamaz.",
      ),
    },
  ] as const;
  return (
    <MerchantShell locale={locale} active="setup">
      <div className="m-page-heading">
        <div>
          <h1>{t("Store setup", "إعداد المتجر", "Kurulum ayarları")}</h1>
          <p>
            {t(
              "Review your store settings, then test the customer experience.",
              "راجع إعدادات متجرك، ثم اختبر تجربة العميل.",
              "Mağaza ayarlarınızı inceleyin, ardından müşteri deneyimini test edin.",
            )}
          </p>
        </div>
        <RefreshSetupStatus
          label={t("Refresh status", "تحديث الحالة", "Durumu yenile")}
          pendingLabel={t("Refreshing…", "جارٍ التحديث…", "Yenileniyor…")}
        />
        <noscript>
          <a href={`/${locale}/setup`}>
            {t("Refresh status", "تحديث الحالة", "Durumu yenile")}
          </a>
        </noscript>
      </div>
      <section className="m-panel">
        <h2>{t("Start here", "ابدأ هنا", "Buradan başlayın")}</h2>
        <p>
          {t(
            "Use these four steps to find your saved settings. A setting found here still needs your review and a customer test; it does not mean the store is ready to open.",
            "استخدم الخطوات الأربع للعثور على إعداداتك المحفوظة. وجود الإعداد لا يغني عن مراجعته واختبار تجربة العميل، ولا يعني أن المتجر جاهز للافتتاح.",
            "Kaydedilmiş ayarlarınızı bu dört adımda bulun. Bir ayarın bulunması, incelemenin ve müşteri testinin yerini tutmaz; mağazanın açılmaya hazır olduğu anlamına gelmez.",
          )}
        </p>
        {unavailable && (
          <p role="alert">
            {t(
              "Some settings could not be checked. Refresh the status to try again. If this continues, contact your store operator. Your saved settings have not been changed.",
              "تعذر التحقق من بعض الإعدادات. حدّث الحالة للمحاولة مجددًا، وإذا استمرت المشكلة فتواصل مع مشغّل متجرك. لم تتغير إعداداتك المحفوظة.",
              "Bazı ayarlar kontrol edilemedi. Yeniden denemek için durumu yenileyin. Sorun sürerse mağaza operatörünüzle iletişime geçin. Kaydedilmiş ayarlarınız değiştirilmedi.",
            )}
          </p>
        )}
        <p className="m-setup-summary">
          {t(
            `${configured} of 4 settings found`,
            `${configured} من 4 إعدادات موجودة`,
            `4 ayardan ${configured} tanesi bulundu`,
          )}
        </p>
        <ol className="m-setup-list">
          {entries.map((e) => {
            const state = states[e.id];
            return (
              <li key={e.id} data-setup-step={e.id}>
                <h3>
                  <a href={`/${locale}/${e.path}`}>{e.title}</a>
                </h3>
                <p>{e.detail}</p>
                <p>
                  <strong className={`m-setup-state m-setup-state-${state}`}>
                    {state === "configured"
                      ? t(
                          "Configuration found — review and test",
                          "وُجد إعداد — راجع واختبر",
                          "Yapılandırma bulundu — inceleyin ve test edin",
                        )
                      : state === "needs_setup"
                        ? t("Setup needed", "يلزم الإعداد", "Kurulum gerekli")
                        : t(
                            "Status unavailable",
                            "الحالة غير متاحة",
                            "Durum kullanılamıyor",
                          )}
                  </strong>
                </p>
              </li>
            );
          })}
        </ol>
      </section>
      <section className="m-panel">
        <h2>
          {t(
            "Before opening the store",
            "قبل فتح المتجر",
            "Mağazayı açmadan önce",
          )}
        </h2>
        <p>
          {t(
            "Before opening, ask your store operator to confirm secure access, image storage, email delivery and backup recovery. Test a complete sandbox purchase with your payment provider. This checklist never enables live payments.",
            "قبل الافتتاح، اطلب من مشغّل متجرك التحقق من الوصول الآمن وحفظ الصور وتسليم البريد واستعادة النسخ الاحتياطية. اختبر عملية شراء كاملة في بيئة الدفع التجريبية. هذه القائمة لا تُفعّل الدفع الحي.",
            "Açılıştan önce mağaza operatörünüzden güvenli erişimi, görsel depolamayı, e-posta teslimini ve yedekten kurtarmayı doğrulamasını isteyin. Ödeme sağlayıcınızla test ortamında eksiksiz bir satın alma deneyin. Bu liste canlı ödemeleri etkinleştirmez.",
          )}
        </p>
        <p>
          {t(
            "Review your store policies and applicable tax and invoice obligations with a qualified adviser before launch.",
            "راجع سياسات متجرك والالتزامات الضريبية ومتطلبات الفواتير المعمول بها مع مستشار مؤهل قبل الإطلاق.",
            "Açılıştan önce mağaza politikalarınızı ve geçerli vergi ve fatura yükümlülüklerinizi yetkin bir danışmanla inceleyin.",
          )}
        </p>
        <div className="m-setup-links">
          <a href={`/${locale}/content`}>
            {t(
              "Store pages and policies",
              "صفحات المتجر والسياسات",
              "Mağaza sayfaları ve politikalar",
            )}
          </a>
          <a href={`/${locale}/payments`}>
            {t("Payment setup", "إعداد الدفع", "Ödeme kurulumu")}
          </a>
          <a href={`/${locale}/security`}>
            {t("Account security", "أمان الحساب", "Hesap güvenliği")}
          </a>
        </div>
      </section>
    </MerchantShell>
  );
}
