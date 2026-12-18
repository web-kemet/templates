import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../../lib/medusa-admin";
import { MerchantShell } from "../../../../components/merchant-shell";
import {
  MerchantImport,
  type ImportJob,
} from "../../../../components/merchant-import";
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
  const query = await searchParams;
  let job: ImportJob | undefined,
    jobs: { id: string; state: string; created_at: string }[] = [],
    unavailable = false;
  try {
    jobs = (await admin<{ jobs: typeof jobs }>("/product-imports")).jobs;
    if (query.id) {
      if (!/^imp_[a-f0-9]{32}$/.test(query.id)) throw Error("ID");
      job = (await admin<{ job: ImportJob }>(`/product-imports/${query.id}`))
        .job;
    }
  } catch {
    unavailable = true;
  }
  return (
    <MerchantShell locale={locale} active="products">
      <MerchantImport
        locale={locale}
        job={job}
        jobs={jobs}
        error={query.error}
        unavailable={unavailable}
      />
    </MerchantShell>
  );
}
