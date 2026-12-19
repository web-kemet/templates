import { admin } from "../lib/medusa-admin";
type Data = {
  accounting: { generated_at: string; count: number; summary: string[][] };
  movements: { generated_at: string; count: number; summary: string[][] };
  daily: { date: string; currency: string; orders: number; totals: string[] }[];
  statuses: { status: string; count: number }[];
  range?: { timezone: string; from?: string; to?: string };
};
export async function MerchantAnalytics({
  locale,
  filters,
}: {
  locale: "en" | "ar" | "tr";
  filters: Record<string, string>;
}) {
  const t = (en: string, ar: string, tr: string) =>
    locale === "ar" ? ar : locale === "tr" ? tr : en;
  let data: Data;
  try {
    data = await admin<Data>(
      "/merchant-analytics?" + new URLSearchParams(filters),
    );
  } catch {
    return (
      <section className="m-panel" role="alert">
        {t(
          "Analytics unavailable. Narrow the date range (maximum 5,000 orders and 5,000 payment events); incomplete accounting is never displayed as zero.",
          "التحليلات غير متاحة. قلّص المدة (بحد أقصى ٥٬٠٠٠ طلب و٥٬٠٠٠ حركة دفع)؛ لا تُعرض البيانات الناقصة كأصفار.",
          "Analiz kullanılamıyor. Tarih aralığını daraltın (en fazla 5.000 sipariş ve 5.000 ödeme hareketi); eksik kayıtlar sıfır gösterilmez.",
        )}
      </section>
    );
  }
  const table = (headers: string[], rows: string[][]) => (
    <div className="m-table-scroll">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j}>
                  <bdi>{v}</bdi>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && (
        <p>
          {t(
            "No matching records.",
            "لا توجد سجلات مطابقة.",
            "Eşleşen kayıt yok.",
          )}
        </p>
      )}
    </div>
  );
  const currency = t("Currency", "العملة", "Para birimi"),
    orders = t("Orders", "الطلبات", "Siparişler");
  const statusName = (status: string) =>
    ({
      pending: t("Processing", "قيد المعالجة", "İşleniyor"),
      completed: t("Completed", "مكتمل", "Tamamlandı"),
      canceled: t("Cancelled", "ملغى", "İptal edildi"),
      archived: t("Archived", "مؤرشف", "Arşivlendi"),
      requires_action: t("Requires action", "يتطلب إجراءً", "İşlem gerekli"),
    })[status] || status;
  const dailyHeaders = [
    t("Date", "التاريخ", "Tarih"),
    currency,
    orders,
    t("Current total", "الإجمالي الحالي", "Güncel toplam"),
  ];
  const dailyRows = [...data.daily]
    .reverse()
    .map((d) => [d.date, d.currency, String(d.orders), d.totals[1]]);
  return (
    <section className="m-panel" data-merchant-analytics>
      <h2>{t("Business activity", "نشاط المتجر", "Mağaza etkinliği")}</h2>
      <p>
        {t(
          "Order totals are current accounting for orders created in the selected range, including cancelled orders. They are not gross sales, profit or tax reports. Currencies are never combined.",
          "إجماليات الطلبات هي القيم المحاسبية الحالية للطلبات المنشأة خلال المدة، بما فيها الملغاة. ليست تقرير مبيعات إجمالية أو أرباح أو ضرائب. لا تُجمع العملات.",
          "Sipariş toplamları, seçili aralıkta oluşturulan iptal edilmiş siparişler dahil güncel muhasebe değerleridir. Brüt satış, kâr veya vergi raporu değildir. Para birimleri birleştirilmez.",
        )}
      </p>
      <dl>
        <div>
          <dt>{orders}</dt>
          <dd>{data.accounting.count}</dd>
        </div>
        <div>
          <dt>{t("Payment events", "حركات الدفع", "Ödeme hareketleri")}</dt>
          <dd>{data.movements.count}</dd>
        </div>
        <div>
          <dt>
            {t(
              "Calendar timezone",
              "المنطقة الزمنية للتقويم",
              "Takvim saat dilimi",
            )}
          </dt>
          <dd>
            <bdi>{data.range?.timezone || filters.timezone || "UTC"}</bdi>
          </dd>
        </div>
      </dl>
      <h3>
        {t(
          "Orders created in range",
          "الطلبات المنشأة خلال المدة",
          "Aralıkta oluşturulan siparişler",
        )}
      </h3>
      {table(
        [
          currency,
          orders,
          t("Original total", "الإجمالي الأصلي", "İlk toplam"),
          t("Current total", "الإجمالي الحالي", "Güncel toplam"),
          t("Paid to date", "المدفوع حتى الآن", "Bugüne kadar ödenen"),
          t("Refunded to date", "المسترد حتى الآن", "Bugüne kadar iade"),
        ],
        data.accounting.summary,
      )}
      <h3>
        {t(
          "Payment activity recorded in range",
          "حركات الدفع المسجلة خلال المدة",
          "Aralıkta kaydedilen ödeme hareketleri",
        )}
      </h3>
      <p>
        {t(
          "Recorded capture/refund times, not order dates or bank settlement. This dataset has its own snapshot timestamp.",
          "حسب وقت تسجيل التحصيل والاسترداد، لا تاريخ الطلب أو التسوية البنكية. لهذه البيانات وقت لقطة مستقل.",
          "Sipariş veya banka mutabakat tarihi değil, tahsilat/iade kayıt zamanı kullanılır. Bu veri kümesinin ayrı anlık görüntü zamanı vardır.",
        )}
      </p>
      {table(
        [
          currency,
          t("Captures", "التحصيلات", "Tahsilatlar"),
          t("Refunds", "الاستردادات", "İadeler"),
          t("Captured", "المحصّل", "Tahsil edilen"),
          t("Refunded", "المسترد", "İade edilen"),
          t(
            "Captured minus refunded",
            "التحصيل ناقص الاسترداد",
            "Tahsilat eksi iade",
          ),
        ],
        data.movements.summary,
      )}
      <h3>
        {t(
          "Order status distribution",
          "توزيع حالات الطلبات",
          "Sipariş durumu dağılımı",
        )}
      </h3>
      {table(
        [t("Status", "الحالة", "Durum"), orders],
        data.statuses.map((s) => [statusName(s.status), String(s.count)]),
      )}
      <h3>
        {t(
          "Daily order activity — latest 31 date/currency rows",
          "نشاط الطلبات اليومي — آخر ٣١ صفاً حسب التاريخ والعملة",
          "Günlük sipariş etkinliği — son 31 tarih/para birimi satırı",
        )}
      </h3>
      {table(dailyHeaders, dailyRows.slice(0, 31))}
      {dailyRows.length > 31 && (
        <details>
          <summary>
            {t(
              "Show earlier date/currency rows",
              "عرض صفوف التاريخ والعملات السابقة",
              "Önceki tarih/para birimi satırlarını göster",
            )}{" "}
            ({dailyRows.length - 31})
          </summary>
          {table(dailyHeaders, dailyRows.slice(31))}
        </details>
      )}
      <p>
        {t(
          "Days without orders are omitted, not evidence that payment activity was zero. Daily amounts are current order totals grouped by creation date in the selected timezone.",
          "تُحذف الأيام دون طلبات، ولا يعني ذلك انعدام حركات الدفع. القيم اليومية هي إجماليات الطلبات الحالية حسب تاريخ الإنشاء في المنطقة الزمنية المحددة.",
          "Sipariş olmayan günler gösterilmez; bu, ödeme hareketi olmadığı anlamına gelmez. Günlük tutarlar, seçili saat dilimindeki oluşturulma tarihine göre güncel sipariş toplamlarıdır.",
        )}
      </p>
      <p>
        {t("Snapshots (UTC)", "أوقات اللقطات (UTC)", "Anlık görüntüler (UTC)")}:{" "}
        <bdi>{data.accounting.generated_at}</bdi> /{" "}
        <bdi>{data.movements.generated_at}</bdi>
      </p>
      <p>
        {t(
          "Use the downloads below for full bounded detail; large exports use the existing private background jobs.",
          "استخدم التنزيلات أدناه للتفاصيل ضمن الحدود؛ التصدير الأكبر يستخدم المهام الخلفية الخاصة.",
          "Sınırlı tüm ayrıntılar için aşağıdaki indirmeleri kullanın; büyük dışa aktarımlar mevcut özel arka plan işlerini kullanır.",
        )}
      </p>
    </section>
  );
}
