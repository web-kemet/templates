import { queueReportExport } from "../../../lib/report-actions";
import { MerchantSubmit } from "../../../components/merchant-submit";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import {
  reportRange,
  REPORT_PRESETS,
  type ReportRange,
} from "@bubbles/reporting";
import { requireMerchant } from "../../../lib/medusa-admin";
import { MerchantShell } from "../../../components/merchant-shell";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const ar = locale === "ar";
  const input = await searchParams;
  let range: ReportRange | undefined,
    error = false;
  if (Object.keys(input).length) {
    try {
      range = reportRange(input);
    } catch {
      error = true;
    }
  }
  const names: Record<string, [string, string]> = {
    today: ["Today", "اليوم"],
    yesterday: ["Yesterday", "أمس"],
    last7: ["Last 7 days (including today)", "آخر ٧ أيام بما فيها اليوم"],
    last30: ["Last 30 days (including today)", "آخر ٣٠ يومًا بما فيها اليوم"],
    month: ["This month", "هذا الشهر"],
    "previous-month": ["Previous month", "الشهر السابق"],
    ytd: ["Year to date", "من بداية السنة"],
    custom: ["Custom dates", "تواريخ مخصصة"],
    all: ["All retained history", "كل السجل المحتفظ به"],
  };
  const download = (format: string) => {
    const q = new URLSearchParams({
      format,
      timezone: range!.timezone,
      preset: range!.from ? "custom" : "all",
    });
    if (range!.from && range!.to) {
      q.set("from", range!.from);
      q.set("to", range!.to);
    }
    return "/api/merchant/reports?" + q.toString();
  };
  return (
    <MerchantShell locale={locale} active="reports">
      <div className="m-page-heading">
        <h1>{ar ? "تقارير محاسبة الطلبات" : "Order accounting reports"}</h1>
      </div>
      <section className="m-panel">
        <a href={`/${locale}/reports/jobs`}>
          {ar ? "ملفات التقارير الخاصة" : "Private report files"}
        </a>
        <h2>{ar ? "إعداد فترة التقرير" : "Prepare report range"}</h2>
        <p>
          {ar
            ? "اختر المنطقة الزمنية والفترة، ثم راجع الحدود الدقيقة قبل التنزيل. الحد ٥٠٠٠ طلب؛ تُرفض النتائج الأكبر ولا تُقتطع. العملات منفصلة ولا تحويل بينها."
            : "Choose a timezone and period, then review the exact boundaries before downloading. Maximum 5,000 orders: larger results reject, never truncate. Currencies stay separate; no conversion."}
        </p>
        <p>
          {ar
            ? "يعرض التقرير المحاسبة الحالية للطلبات المنشأة خلال الفترة، وليس حركة المدفوعات خلال الفترة أو الربح أو فاتورة ضريبية. تُستبعد المسودات والطلبات المحذوفة. المبالغ نص عشري دقيق."
            : "This reports current accounting for orders created in the range—not payment movements during the range, profit, or a tax invoice. Draft and deleted orders are excluded. Amounts are exact decimal text."}
        </p>
        <form action={`/${locale}/reports`} method="get">
          <label>
            {ar ? "المنطقة الزمنية (IANA)" : "Timezone (IANA)"}
            <input
              name="timezone"
              required
              maxLength={80}
              defaultValue={range?.timezone || "UTC"}
              placeholder="Europe/Istanbul"
              dir="ltr"
            />
          </label>
          <label>
            {ar ? "الفترة" : "Period"}
            <select name="preset" defaultValue={range?.preset || "last30"}>
              {REPORT_PRESETS.map((p) => (
                <option key={p} value={p}>
                  {names[p][ar ? 1 : 0]}
                </option>
              ))}
            </select>
          </label>
          <p>
            {ar
              ? "املأ التاريخين للفترة المخصصة فقط؛ اتركهما فارغين للفترات الجاهزة."
              : "Fill both dates only for Custom dates; leave them blank for presets."}
          </p>
          <label>
            {ar ? "من (يوم محلي شامل)" : "From (local day, inclusive)"}
            <input
              type="date"
              name="from"
              defaultValue={range?.preset === "custom" ? range.from : undefined}
            />
          </label>
          <label>
            {ar ? "إلى (يوم محلي شامل)" : "Through (local day, inclusive)"}
            <input
              type="date"
              name="to"
              defaultValue={range?.preset === "custom" ? range.to : undefined}
            />
          </label>
          <button className="m-button" type="submit">
            {ar ? "مراجعة الفترة" : "Review range"}
          </button>
        </form>
        {error && (
          <p role="alert">
            {ar
              ? "تحقق من المنطقة الزمنية والفترة والتاريخين. لا يمكن استخدام يوم غير موجود في المنطقة المحددة."
              : "Check timezone, preset and dates. Invalid or skipped local dates are not accepted."}
          </p>
        )}
        {range && (
          <section aria-labelledby="report-range">
            <h2 id="report-range">
              {ar ? "الفترة المختارة" : "Selected range"}
            </h2>
            <dl>
              <dt>{ar ? "المنطقة الزمنية" : "Timezone"}</dt>
              <dd>
                <bdi>{range.timezone}</bdi>
              </dd>
              <dt>
                {ar ? "الأيام المحلية (شاملة)" : "Local days (inclusive)"}
              </dt>
              <dd>
                <bdi>
                  {range.from && range.to
                    ? `${range.from} — ${range.to}`
                    : ar
                      ? "كل السجل المحتفظ به"
                      : "All retained history"}
                </bdi>
              </dd>
              <dt>{ar ? "البداية UTC (شاملة)" : "UTC start (inclusive)"}</dt>
              <dd>
                <bdi>
                  {range.start || (ar ? "بلا حد بداية" : "No lower bound")}
                </bdi>
              </dd>
              <dt>{ar ? "النهاية UTC (غير شاملة)" : "UTC end (exclusive)"}</dt>
              <dd>
                <bdi>
                  {range.end ||
                    (ar ? "وقت إنشاء التقرير" : "Report snapshot cutoff")}
                </bdi>
              </dd>
            </dl>
            <p>
              {ar
                ? "تُثبّت أيام الفترة المختارة في روابط التنزيل. تُقرأ المحاسبة الحالية عند إنشاء الملف، وليس عند المعاينة."
                : "Download links pin these selected calendar days. Current accounting is read when the file is generated, not at this range preview."}
            </p>
            <form action={queueReportExport}>
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="timezone" value={range.timezone} />
              <input
                type="hidden"
                name="preset"
                value={range.from ? "custom" : "all"}
              />
              <input type="hidden" name="from" value={range.from || ""} />
              <input type="hidden" name="to" value={range.to || ""} />
              <label>
                {ar ? "تنسيق الملف الخلفي" : "Background file format"}
                <select name="format">
                  <option value="xlsx">XLSX</option>
                  <option value="csv">CSV</option>
                </select>
              </label>
              <p>
                {ar
                  ? "حتى ٢٠٠٠٠ طلب، ملف خاص لمدة ٢٤ ساعة. تُرفض النتائج الأكبر دون اقتطاع."
                  : "Up to 20,000 orders; private file expires after 24 hours. Larger results reject without truncation."}
              </p>
              <MerchantSubmit>
                {ar ? "إنشاء تقرير في الخلفية" : "Generate background report"}
              </MerchantSubmit>
            </form>
            <p>
              {ar
                ? "تنزيل مباشر حتى ٥٠٠٠ طلب:"
                : "Direct download up to 5,000 orders:"}
            </p>
            <a className="m-button" href={download("xlsx")}>
              {ar ? "تنزيل XLSX" : "Download XLSX"}
            </a>{" "}
            <a href={download("csv")}>{ar ? "تنزيل CSV" : "Download CSV"}</a>
          </section>
        )}
      </section>
    </MerchantShell>
  );
}
