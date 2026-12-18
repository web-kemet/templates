import { message } from "@bubbles/locale/merchant-messages";
import { merchantDate, isLocale } from "@bubbles/locale/merchant";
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
  const states: Record<string, [string, string, string]> = {
    queued: [
      message("en", "m0225"),
      message("ar", "m0225"),
      message("tr", "m0225"),
    ],
    running: [
      message("en", "m0910"),
      message("ar", "m0910"),
      message("tr", "m0910"),
    ],
    complete: [
      message("en", "m0911"),
      message("ar", "m0911"),
      message("tr", "m0911"),
    ],
    failed: [
      message("en", "m0912"),
      message("ar", "m0912"),
      message("tr", "m0912"),
    ],
    canceled: [
      message("en", "m0913"),
      message("ar", "m0913"),
      message("tr", "m0913"),
    ],
    expired: [
      message("en", "m0642"),
      message("ar", "m0642"),
      message("tr", "m0642"),
    ],
  };
  return (
    <MerchantShell locale={locale} active="reports">
      <div className="m-page-heading">
        <h1>{message(locale, "m0780")}</h1>
        <a href={`/${locale}/reports`}>{message(locale, "m0781")}</a>
      </div>
      <section className="m-panel">
        <p>{message(locale, "m0782")}</p>
        <a href={`/${locale}/reports/jobs`}>{message(locale, "m0256")}</a>
        {q.error && <p role="alert">{message(locale, "m0783")}</p>}
        {!jobs ? (
          <p role="alert">{message(locale, "m0784")}</p>
        ) : jobs.length === 0 ? (
          <p>{message(locale, "m0785")}</p>
        ) : (
          jobs.map((job) => (
            <article key={job.id} className="m-panel">
              <h2 style={{ overflowWrap: "anywhere" }}>
                <bdi>{job.id}</bdi>
              </h2>
              {q.id === job.id && (
                <p role="status">{message(locale, "m0786")}</p>
              )}
              <p>
                {
                  (states[job.state] || [
                    message("en", "m0914"),
                    message("ar", "m0914"),
                    message("tr", "m0914"),
                  ])[locale === "tr" ? 2 : ar ? 1 : 0]
                }
              </p>
              <dl>
                <dt>{message(locale, "m0787")}</dt>
                <dd>
                  {job.filters.dataset === "movements"
                    ? message(locale, "m0788")
                    : message(locale, "m0789")}
                </dd>
                <dt>{message(locale, "m0790")}</dt>
                <dd>
                  <bdi>{job.filters.timezone}</bdi>
                </dd>
                <dt>{message(locale, "m0791")}</dt>
                <dd>
                  <bdi>
                    {job.filters.from && job.filters.to
                      ? `${job.filters.from} — ${job.filters.to}`
                      : message(locale, "m0792")}
                  </bdi>
                </dd>
                <dt>{message(locale, "m0793")}</dt>
                <dd>
                  <bdi>{merchantDate(locale, job.expires_at)}</bdi>
                </dd>
                {job.snapshot_at && (
                  <>
                    <dt>{message(locale, "m0794")}</dt>
                    <dd>
                      <bdi>{merchantDate(locale, job.snapshot_at)}</bdi>
                    </dd>
                    <dt>
                      {job.filters.dataset === "movements"
                        ? message(locale, "m0795")
                        : message(locale, "m0397")}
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
                    {message(locale, "m0796")} (
                    {job.filters.format.toUpperCase()})
                  </a>
                )}
              {job.state === "queued" && (
                <form action={cancelReportExport}>
                  <input type="hidden" name="locale" value={locale} />
                  <input type="hidden" name="id" value={job.id} />
                  <MerchantSubmit>{message(locale, "m0797")}</MerchantSubmit>
                </form>
              )}
            </article>
          ))
        )}
      </section>
    </MerchantShell>
  );
}
