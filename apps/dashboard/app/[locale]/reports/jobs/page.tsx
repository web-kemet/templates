import { isLocale } from "@bubbles/locale";
import { notFound } from "next/navigation";
import { admin, requireMerchant } from "../../../../lib/medusa-admin";
import { MerchantShell } from "../../../../components/merchant-shell";
import { MerchantSubmit } from "../../../../components/merchant-submit";
import { cancelReportExport } from "../../../../lib/report-actions";
type Job = {
  id: string;
  state: string;
  created_at: string;
  expires_at: string;
  snapshot_at: string | null;
  row_count: number | null;
  filters: {
    dataset?: string;
    format: string;
    timezone: string;
    from?: string;
    to?: string;
  };
};
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ id?: string; error?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const ar = locale === "ar",
    q = await searchParams;
  let jobs: Job[] | undefined;
  try {
    jobs = (await admin<{ jobs: Job[] }>("/merchant-report-jobs")).jobs;
  } catch {}
  const states: Record<string, [string, string]> = {
    queued: ["Queued", "في الانتظار"],
    running: ["Generating", "قيد الإنشاء"],
    complete: ["Ready", "جاهز"],
    failed: [
      "Failed — request a new report after checking limits",
      "فشل — تحقق من الحدود ثم اطلب تقريرًا جديدًا",
    ],
    canceled: ["Canceled", "ملغى"],
    expired: ["Expired", "منتهي الصلاحية"],
  };
  return (
    <MerchantShell locale={locale} active="reports">
      <div className="m-page-heading">
        <h1>{ar ? "ملفات التقارير الخاصة" : "Private report files"}</h1>
        <a href={`/${locale}/reports`}>
          {ar ? "إعداد تقرير" : "Prepare report"}
        </a>
      </div>
      <section className="m-panel">
        <p>
          {ar
            ? "حد التقارير الخلفية ٢٠٠٠٠ طلب أو حركة و٨ ميغابايت. طلب واحد نشط و١٠ طلبات خلال ٢٤ ساعة لكل تثبيت. تنتهي الملفات بعد ٢٤ ساعة من الطلب. تُقرأ المحاسبة عند بدء الإنشاء؛ لا تُستأنف المحاولات المتوقفة تلقائيًا."
            : "Background limit: 20,000 orders or movement events / 8 MiB. One active job and 10 requests per rolling 24 hours per installation. Files expire 24 hours after request. Accounting is read when generation starts; abandoned attempts are not automatically retried."}
        </p>
        <a href={`/${locale}/reports/jobs`}>
          {ar ? "تحديث الحالة" : "Refresh status"}
        </a>
        {q.error && (
          <p role="alert">
            {ar
              ? "تعذر تنفيذ الطلب. تحقق من الفترة والحدود والطلب النشط، ثم حدّث الحالة."
              : "Request unavailable. Check filters, limits and active jobs, then refresh status."}
          </p>
        )}
        {!jobs ? (
          <p role="alert">
            {ar ? "تعذر تحميل التقارير." : "Reports unavailable."}
          </p>
        ) : jobs.length === 0 ? (
          <p>{ar ? "لا توجد تقارير بعد." : "No reports yet."}</p>
        ) : (
          jobs.map((job) => (
            <article key={job.id} className="m-panel">
              <h2 style={{ overflowWrap: "anywhere" }}>
                <bdi>{job.id}</bdi>
              </h2>
              {q.id === job.id && (
                <p role="status">
                  {ar ? "التقرير المطلوب" : "Requested report"}
                </p>
              )}
              <p>
                {(states[job.state] || ["Unavailable", "غير متاح"])[ar ? 1 : 0]}
              </p>
              <dl>
                <dt>{ar ? "نوع التقرير" : "Report dataset"}</dt>
                <dd>
                  {job.filters.dataset === "movements"
                    ? ar
                      ? "حركات القبض والاسترداد"
                      : "Capture/refund movements"
                    : ar
                      ? "محاسبة الطلبات"
                      : "Order accounting"}
                </dd>
                <dt>{ar ? "المنطقة الزمنية" : "Timezone"}</dt>
                <dd>
                  <bdi>{job.filters.timezone}</bdi>
                </dd>
                <dt>
                  {ar ? "الأيام المحلية (شاملة)" : "Local days (inclusive)"}
                </dt>
                <dd>
                  <bdi>
                    {job.filters.from && job.filters.to
                      ? `${job.filters.from} — ${job.filters.to}`
                      : ar
                        ? "كل السجل المحتفظ به"
                        : "All retained history"}
                  </bdi>
                </dd>
                <dt>{ar ? "انتهاء الملف (UTC)" : "File expiry (UTC)"}</dt>
                <dd>
                  <bdi>{job.expires_at}</bdi>
                </dd>
                {job.snapshot_at && (
                  <>
                    <dt>{ar ? "وقت اللقطة (UTC)" : "Snapshot (UTC)"}</dt>
                    <dd>
                      <bdi>{job.snapshot_at}</bdi>
                    </dd>
                    <dt>
                      {job.filters.dataset === "movements"
                        ? ar
                          ? "عدد الحركات"
                          : "Movement events"
                        : ar
                          ? "عدد الطلبات"
                          : "Orders"}
                    </dt>
                    <dd>{job.row_count}</dd>
                  </>
                )}
              </dl>
              {job.state === "complete" &&
                new Date(job.expires_at).getTime() > Date.now() && (
                  <a
                    className="m-button"
                    href={`/api/merchant/reports?job=${job.id}`}
                  >
                    {ar ? "تنزيل الملف الخاص" : "Download private file"} (
                    {job.filters.format.toUpperCase()})
                  </a>
                )}
              {job.state === "queued" && (
                <form action={cancelReportExport}>
                  <input type="hidden" name="locale" value={locale} />
                  <input type="hidden" name="id" value={job.id} />
                  <MerchantSubmit>
                    {ar ? "إلغاء التقرير المنتظر" : "Cancel queued report"}
                  </MerchantSubmit>
                </form>
              )}
            </article>
          ))
        )}
      </section>
    </MerchantShell>
  );
}
