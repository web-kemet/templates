import { MerchantAnalytics } from "../../../components/merchant-analytics";
import { message } from "@bubbles/locale/merchant-messages";
import { queueReportExport } from "../../../lib/report-actions";
import { MerchantSubmit } from "../../../components/merchant-submit";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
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
  const dataset = input.dataset === "movements" ? "movements" : "accounting";
  let range: ReportRange | undefined,
    error = false;
  if (Object.keys(input).length) {
    try {
      range = reportRange(input);
    } catch {
      error = true;
    }
  }
  const names: Record<string, [string, string, string]> = {
    today: [
      message("en", "m0915"),
      message("ar", "m0915"),
      message("tr", "m0915"),
    ],
    yesterday: [
      message("en", "m0916"),
      message("ar", "m0916"),
      message("tr", "m0916"),
    ],
    last7: [
      message("en", "m0917"),
      message("ar", "m0917"),
      message("tr", "m0917"),
    ],
    last30: [
      message("en", "m0918"),
      message("ar", "m0918"),
      message("tr", "m0918"),
    ],
    month: [
      message("en", "m0919"),
      message("ar", "m0919"),
      message("tr", "m0919"),
    ],
    "previous-month": [
      message("en", "m0920"),
      message("ar", "m0920"),
      message("tr", "m0920"),
    ],
    ytd: [
      message("en", "m0921"),
      message("ar", "m0921"),
      message("tr", "m0921"),
    ],
    custom: [
      message("en", "m0922"),
      message("ar", "m0922"),
      message("tr", "m0922"),
    ],
    all: [
      message("en", "m0792"),
      message("ar", "m0792"),
      message("tr", "m0792"),
    ],
  };
  const download = (format: string) => {
    const q = new URLSearchParams({
      format,
      dataset,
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
        <h1>{message(locale, "m0798")}</h1>
      </div>
      {!error && (
        <MerchantAnalytics
          locale={locale}
          filters={
            range
              ? {
                  timezone: range.timezone,
                  preset: range.from ? "custom" : "all",
                  ...(range.from && range.to
                    ? { from: range.from, to: range.to }
                    : {}),
                }
              : { preset: "last30", timezone: "UTC" }
          }
        />
      )}
      <section className="m-panel">
        <a href={`/${locale}/reports/jobs`}>{message(locale, "m0780")}</a>
        <h2>{message(locale, "m0799")}</h2>
        <p>{message(locale, "m0800")}</p>
        <p>{message(locale, "m0801")}</p>
        <p>{message(locale, "m0802")}</p>
        <form action={`/${locale}/reports`} method="get">
          <label>
            {message(locale, "m0787")}
            <select name="dataset" defaultValue={dataset}>
              <option value="accounting">{message(locale, "m0803")}</option>
              <option value="movements">{message(locale, "m0804")}</option>
            </select>
          </label>

          <label>
            {message(locale, "m0805")}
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
            {message(locale, "m0806")}
            <select name="preset" defaultValue={range?.preset || "last30"}>
              {REPORT_PRESETS.map((p) => (
                <option key={p} value={p}>
                  {names[p][locale === "tr" ? 2 : ar ? 1 : 0]}
                </option>
              ))}
            </select>
          </label>
          <p>{message(locale, "m0807")}</p>
          <label>
            {message(locale, "m0808")}
            <input
              type="date"
              name="from"
              defaultValue={range?.preset === "custom" ? range.from : undefined}
            />
          </label>
          <label>
            {message(locale, "m0809")}
            <input
              type="date"
              name="to"
              defaultValue={range?.preset === "custom" ? range.to : undefined}
            />
          </label>
          <button className="m-button" type="submit">
            {message(locale, "m0810")}
          </button>
        </form>
        {error && <p role="alert">{message(locale, "m0811")}</p>}
        {range && (
          <section aria-labelledby="report-range">
            <h2 id="report-range">{message(locale, "m0812")}</h2>
            <dl>
              <dt>{message(locale, "m0787")}</dt>
              <dd>
                {dataset === "movements"
                  ? message(locale, "m0788")
                  : message(locale, "m0789")}
              </dd>
              <dt>{message(locale, "m0790")}</dt>
              <dd>
                <bdi>{range.timezone}</bdi>
              </dd>
              <dt>{message(locale, "m0791")}</dt>
              <dd>
                <bdi>
                  {range.from && range.to
                    ? `${range.from} — ${range.to}`
                    : message(locale, "m0792")}
                </bdi>
              </dd>
              <dt>{message(locale, "m0813")}</dt>
              <dd>
                <bdi>{range.start || message(locale, "m0814")}</bdi>
              </dd>
              <dt>{message(locale, "m0815")}</dt>
              <dd>
                <bdi>{range.end || message(locale, "m0816")}</bdi>
              </dd>
            </dl>
            <p>{message(locale, "m0817")}</p>
            <form action={queueReportExport}>
              <input type="hidden" name="locale" value={locale} />
              <input type="hidden" name="dataset" value={dataset} />
              <input type="hidden" name="timezone" value={range.timezone} />
              <input
                type="hidden"
                name="preset"
                value={range.from ? "custom" : "all"}
              />
              <input type="hidden" name="from" value={range.from || ""} />
              <input type="hidden" name="to" value={range.to || ""} />
              <label>
                {message(locale, "m0818")}
                <select name="format">
                  <option value="xlsx">XLSX</option>
                  <option value="csv">CSV</option>
                </select>
              </label>
              <p>{message(locale, "m0819")}</p>
              <MerchantSubmit>{message(locale, "m0820")}</MerchantSubmit>
            </form>
            <p>{message(locale, "m0821")}</p>
            <a className="m-button" href={download("xlsx")}>
              {message(locale, "m0822")}
            </a>{" "}
            <a href={download("csv")}>{message(locale, "m0823")}</a>
          </section>
        )}
      </section>
    </MerchantShell>
  );
}
