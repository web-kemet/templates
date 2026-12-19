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
  let steps: { id: string; state: string }[] = [];
  let unavailable = false;
  try {
    steps = (await admin<{ steps: typeof steps }>("/installation-setup")).steps;
  } catch {
    unavailable = true;
  }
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
        "Choose the default market and countries. Review tax rates and inclusive/exclusive pricing with your adviser; no tax decisions are supplied automatically.",
        "اختر السوق والدول وراجع الضرائب والأسعار مع مستشارك؛ لا تُحدد القرارات الضريبية تلقائياً.",
        "Varsayılan pazarı ve ülkeleri seçin. Vergi ve dahil/hariç fiyatlandırmayı danışmanınızla inceleyin; otomatik vergi kararı verilmez.",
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
  ];
  return (
    <MerchantShell locale={locale} active="overview">
      <div className="m-page-heading">
        <h1>{t("Installation setup", "إعداد التثبيت", "Kurulum ayarları")}</h1>
      </div>
      <section className="m-panel">
        <h2>{t("Start here", "ابدأ هنا", "Buradan başlayın")}</h2>
        <p>
          {t(
            "Your merchant account uses the normal protected login. This checklist reads current native settings; it never activates payments, sends email, creates demo data or approves a deployment.",
            "يستخدم حساب التاجر تسجيل الدخول المحمي. تقرأ القائمة الإعدادات الحالية ولا تُفعّل الدفع أو البريد أو بيانات تجريبية أو تعتمد النشر.",
            "Satıcı hesabınız normal korumalı girişi kullanır. Bu liste mevcut ayarları okur; ödemeleri veya e-postayı etkinleştirmez, örnek veri oluşturmaz ya da dağıtımı onaylamaz.",
          )}
        </p>
        {unavailable && (
          <p role="alert">
            {t(
              "Setup status unavailable. No missing settings are assumed complete. Retry after checking the backend.",
              "حالة الإعداد غير متاحة؛ لا تُعتبر الإعدادات مكتملة. أعد المحاولة بعد فحص الخادم.",
              "Kurulum durumu kullanılamıyor. Eksik ayarlar tamamlanmış sayılmaz. Sunucuyu kontrol edip yeniden deneyin.",
            )}
          </p>
        )}
        <ol>
          {entries.map((e) => {
            const state = steps.find((s) => s.id === e.id)?.state;
            return (
              <li key={e.id}>
                <h3>
                  <a href={`/${locale}/${e.path}`}>{e.title}</a>
                </h3>
                <p>{e.detail}</p>
                <p>
                  <strong>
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
            "Operator checks remain required: HTTPS and secure sessions, Redis/workers, persistent media, backups and restore. Connect Brevo and approved payment sandboxes only through their reviewed setup. Verify a real purchase-to-order journey and customer ownership before handover. No live payment activation is performed here.",
            "يلزم فحص HTTPS والجلسات وRedis والوسائط والنسخ والاستعادة. اربط Brevo وبيئات الدفع المعتمدة وفق الإعداد المراجع واختبر رحلة شراء وملكية الطلب. لا يُفعّل الدفع الحي هنا.",
            "HTTPS ve güvenli oturumlar, Redis/işçiler, kalıcı medya, yedekleme ve geri yükleme operatörce doğrulanmalıdır. Brevo ve onaylı ödeme test ortamlarını incelenmiş kurulumla bağlayın. Gerçek satın alma ve sipariş sahipliğini doğrulayın. Canlı ödeme burada etkinleştirilmez.",
          )}
        </p>
        <a href={`/${locale}/security`}>
          {t("Account security", "أمان الحساب", "Hesap güvenliği")}
        </a>
      </section>
    </MerchantShell>
  );
}
