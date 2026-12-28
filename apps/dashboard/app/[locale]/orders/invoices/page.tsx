export const metadata = { referrer: "same-origin" as const };
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../../lib/medusa-admin";
import { MerchantShell } from "../../../../components/merchant-shell";
type Data = {
  enabled: boolean;
  environment?: "production" | "test";
  production_issuance_available: boolean;
  documents: {
    id: string;
    order_id: string;
    kind: "invoice" | "credit_note";
    original_id: string | null;
    state:
      | "review_required"
      | "awaiting_production_issuer"
      | "test_source_connected";
    reason: string;
    created_at: string;
    gross_minor: string | null;
    net_minor: string | null;
    tax_minor: string | null;
    currency: "sar";
  }[];
};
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
  let data: Data | undefined;
  try {
    const r = await admin<Data>("/saudi-order-documents");
    if (
      typeof r.enabled !== "boolean" ||
      typeof r.production_issuance_available !== "boolean" ||
      !Array.isArray(r.documents) ||
      r.documents.length > 100 ||
      (r.enabled && !["test", "production"].includes(String(r.environment)))
    )
      throw Error();
    for (const d of r.documents)
      if (
        !["invoice", "credit_note"].includes(d.kind) ||
        ![
          "review_required",
          "awaiting_production_issuer",
          "test_source_connected",
        ].includes(d.state) ||
        typeof d.order_id !== "string" ||
        typeof d.id !== "string" ||
        (d.gross_minor !== null &&
          !/^(0|[1-9][0-9]{0,15})$/.test(d.gross_minor))
      )
        throw Error();
    data = r;
  } catch {}
  const money = (v: string) =>
    `${v.length < 3 ? "0" : v.slice(0, -2)}.${v.slice(-2).padStart(2, "0")} SAR`;
  return (
    <MerchantShell locale={locale} active="orders">
      <h1>
        {t(
          "Saudi order documents",
          "مستندات الطلبات السعودية",
          "Suudi Arabistan sipariş belgeleri",
        )}
      </h1>
      <p>
        <a href={`/${locale}/orders`}>
          {t("Back to orders", "العودة إلى الطلبات", "Siparişlere dön")}
        </a>{" "}
        ·{" "}
        <a href={`/${locale}/settings/invoicing`}>
          {t("Invoicing setup", "إعداد الفوترة", "Faturalama kurulumu")}
        </a>
      </p>
      <p>
        {t(
          "This page shows accounting connected to invoice and credit-note requests. A connected request is not an issued legal invoice.",
          "تعرض هذه الصفحة القيود المحاسبية المرتبطة بطلبات الفواتير والإشعارات الدائنة. الطلب المرتبط ليس فاتورة نظامية صادرة.",
          "Bu sayfa fatura ve alacak notu isteklerine bağlanan muhasebe kayıtlarını gösterir. Bağlanan bir istek, düzenlenmiş yasal fatura değildir.",
        )}
      </p>
      <p>
        <a href={`/${locale}/settings/invoicing/production`}>
          {t("Production invoicing", "الفوترة الفعلية", "Gerçek faturalama")}
        </a>
      </p>
      <p>
        <a href={`/${locale}/orders/invoices`}>
          {t(
            "Reload document status",
            "إعادة تحميل حالة المستندات",
            "Belge durumunu yeniden yükle",
          )}
        </a>
      </p>
      {!data ? (
        <p role="alert">
          {t(
            "Document status is unavailable. Reload or ask your installation operator to check the connection.",
            "حالة المستندات غير متاحة. أعد التحميل أو اطلب من مسؤول التثبيت فحص الربط.",
            "Belge durumu kullanılamıyor. Yeniden yükleyin veya kurulum yöneticinizden bağlantıyı kontrol etmesini isteyin.",
          )}
        </p>
      ) : !data.enabled ? (
        <p role="status">
          {t(
            "Order-document intake is not enabled for this installation.",
            "ربط مستندات الطلبات غير مفعّل لهذا التثبيت.",
            "Bu kurulumda sipariş belgesi alımı etkin değil.",
          )}
        </p>
      ) : (
        <>
          {!data.production_issuance_available ? (
            <p role="alert">
              {t(
                "Production invoice issuance is not available. Connected accounting must not be sent to customers as an issued tax invoice.",
                "إصدار الفواتير الفعلية غير متاح. لا ترسل القيود المرتبطة إلى العملاء بصفتها فاتورة ضريبية صادرة.",
                "Gerçek fatura düzenleme kullanılamıyor. Bağlanan muhasebe kayıtları müşterilere düzenlenmiş vergi faturası olarak gönderilmemelidir.",
              )}
            </p>
          ) : (
            <p>
              {t(
                "Production issuance is configured. Open production invoicing for issued documents and authority status.",
                "الفوترة الفعلية مهيأة. افتح الفوترة الفعلية للمستندات الصادرة وحالة الهيئة.",
                "Gerçek faturalama yapılandırıldı. Düzenlenen belgeler ve yetkili sistem durumu için gerçek faturalamayı açın.",
              )}
            </p>
          )}
          <p>
            {data.environment === "test"
              ? t(
                  "Test payment sources only",
                  "مصادر دفع تجريبية فقط",
                  "Yalnızca test ödeme kaynakları",
                )
              : t(
                  "Production payment sources only",
                  "مصادر دفع فعلية فقط",
                  "Yalnızca gerçek ödeme kaynakları",
                )}
          </p>
          {!data.documents.length ? (
            <p>
              {t(
                "No connected documents yet. Only eligible captures and accounted refunds after the configured start time are included.",
                "لا توجد مستندات مرتبطة بعد. تُدرج فقط التحصيلات المؤهلة والمبالغ المستردة المثبتة محاسبيًا بعد وقت البدء المحدد.",
                "Henüz bağlanan belge yok. Yalnızca yapılandırılan başlangıç zamanından sonraki uygun tahsilatlar ve muhasebeleştirilmiş iadeler dahildir.",
              )}
            </p>
          ) : null}
          {data.documents.map((d) => (
            <section
              className="m-panel"
              key={d.id}
              style={{ overflowWrap: "anywhere" }}
            >
              <p>
                <a
                  href={`/${locale}/settings/invoicing/production?source=${d.id}`}
                >
                  {t("Open issuance", "فتح الإصدار", "Düzenlemeyi aç")}
                </a>
              </p>
              <h2>
                {d.kind === "invoice"
                  ? t("Invoice request", "طلب فاتورة", "Fatura isteği")
                  : t(
                      "Credit-note request",
                      "طلب إشعار دائن",
                      "Alacak notu isteği",
                    )}
              </h2>
              <p>
                {t("Order", "الطلب", "Sipariş")}: {d.order_id}
              </p>
              {d.gross_minor !== null ? (
                <p>
                  {t(
                    "Paid allocation",
                    "المبلغ الموزّع من الدفعة",
                    "Ödemeden ayrılan tutar",
                  )}
                  : {money(d.gross_minor)}
                </p>
              ) : null}
              <p>
                {d.state === "review_required"
                  ? t(
                      "Review required — do not issue",
                      "تلزم المراجعة — لا تُصدر المستند",
                      "İnceleme gerekli — belgeyi düzenlemeyin",
                    )
                  : d.state === "test_source_connected"
                    ? t(
                        "Test accounting connected — not issued",
                        "رُبط القيد التجريبي — لم يُصدر المستند",
                        "Test muhasebesi bağlandı — belge düzenlenmedi",
                      )
                    : t(
                        "Accounting connected — waiting for production issuer",
                        "رُبط القيد — بانتظار مُصدر الفواتير الفعلية",
                        "Muhasebe bağlandı — gerçek fatura düzenleyicisi bekleniyor",
                      )}
              </p>
              {d.original_id ? (
                <p>
                  {t(
                    "Original invoice request",
                    "طلب الفاتورة الأصلي",
                    "Özgün fatura isteği",
                  )}
                  : {d.original_id}
                </p>
              ) : null}
            </section>
          ))}
          <p>
            {t(
              "Latest 100 connected requests. No automatic authority submission or resend is performed here.",
              "آخر ١٠٠ طلب مرتبط. لا يتم هنا إرسال تلقائي إلى الهيئة أو إعادة إرسال.",
              "Son 100 bağlanan istek. Burada yetkili sisteme otomatik gönderim veya yeniden gönderim yapılmaz.",
            )}
          </p>
        </>
      )}
    </MerchantShell>
  );
}
