"use server";
import { merchantLocale } from "@bubbles/locale/merchant";

import { admin, requireMerchant } from "./medusa-admin";
import { redirect } from "next/navigation";
import { reportRange } from "@bubbles/reporting";
export async function queueReportExport(form: FormData) {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  let id = "";
  try {
    const raw = Object.fromEntries(
      ["preset", "timezone", "from", "to", "format", "dataset"].map((k) => [
        k,
        String(form.get(k) || (k === "dataset" ? "accounting" : "")),
      ]),
    );
    reportRange(raw);
    if (!["csv", "xlsx"].includes(raw.format)) throw Error();
    const result = await admin<{ job: { id: string } }>(
      "/merchant-report-jobs",
      raw,
    );
    if (!/^rpt_[a-f0-9]{32}$/.test(result.job.id)) throw Error();
    id = result.job.id;
  } catch {}
  redirect(
    id
      ? `/${locale}/reports/jobs?id=${id}`
      : `/${locale}/reports/jobs?error=queue`,
  );
}
export async function cancelReportExport(form: FormData) {
  const locale = merchantLocale(form.get("locale"));
  await requireMerchant(locale);
  const id = String(form.get("id") || "");
  let failed = true;
  if (/^rpt_[a-f0-9]{32}$/.test(id)) {
    try {
      await admin(`/merchant-report-jobs/${id}`, { operation: "cancel" });
      failed = false;
    } catch {}
  }
  redirect(`/${locale}/reports/jobs${failed ? "?error=cancel" : ""}`);
}
