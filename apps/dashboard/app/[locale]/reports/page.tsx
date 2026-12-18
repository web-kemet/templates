import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import { requireMerchant } from "../../../lib/medusa-admin";
import { MerchantShell } from "../../../components/merchant-shell";
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const ar = locale === "ar";
  return (
    <MerchantShell locale={locale} active="reports">
      <div className="m-page-heading">
        <h1>{ar ? "تقارير محاسبة الطلبات" : "Order accounting reports"}</h1>
      </div>
      <section className="m-panel">
        <h2>{ar ? "تنزيل البيانات الفعلية" : "Download actual records"}</h2>
        <p>
          {ar
            ? "التواريخ حسب UTC وشاملة لليومين. استخدم رابط كل السجل لتنزيل السجل المحتفظ به. الحد ٥٠٠٠ طلب؛ لا تُقتطع النتائج، بل يُرفض التقرير الأكبر. العملات منفصلة ولا تحويل بينها."
            : "Dates use UTC and include both selected days. Use the separate all-history download for all retained history. Maximum 5,000 orders: larger reports are rejected, never silently truncated. Currencies are separate; no exchange conversion."}
        </p>
        <p>
          {ar
            ? "يعرض التقرير المحاسبة الحالية للطلبات المنشأة خلال الفترة، وليس حركة المدفوعات خلال الفترة أو الربح أو فاتورة ضريبية. تُستبعد المسودات والطلبات المحذوفة. المبالغ نص عشري دقيق."
            : "This reports current accounting for orders created in the range—not payment movements during the range, profit, or a tax invoice. Draft and deleted orders are excluded. Amounts are exact decimal text."}
        </p>
        <form action="/api/merchant/reports" method="get">
          <label>
            {ar ? "من (UTC)" : "From (UTC)"}
            <input type="date" name="from" required />
          </label>
          <label>
            {ar ? "إلى (UTC)" : "Through (UTC)"}
            <input type="date" name="to" required />
          </label>
          <label>
            {ar ? "التنسيق" : "Format"}
            <select name="format">
              <option value="xlsx">XLSX</option>
              <option value="csv">CSV</option>
            </select>
          </label>
          <button className="m-button" type="submit">
            {ar ? "تنزيل الفترة المحددة" : "Download selected range"}
          </button>
        </form>
        <p>
          <a className="m-button" href="/api/merchant/reports?format=xlsx">
            {ar ? "كل السجل المحتفظ به (XLSX)" : "All retained history (XLSX)"}
          </a>{" "}
          <a href="/api/merchant/reports?format=csv">
            {ar ? "كل السجل (CSV)" : "All history (CSV)"}
          </a>
        </p>
      </section>
    </MerchantShell>
  );
}
