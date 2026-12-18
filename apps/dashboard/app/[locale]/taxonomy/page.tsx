import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../lib/medusa-admin";
import type { TaxonomyState } from "../../../lib/taxonomy-types";
import { MerchantShell } from "../../../components/merchant-shell";
import { MerchantTaxonomy } from "../../../components/merchant-taxonomy";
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
  const q = await searchParams;
  let state: TaxonomyState | undefined;
  const kind = q.kind === "category" ? "category" : "collection",
    page =
      typeof q.page === "string" && /^[1-9]\d?$/.test(q.page)
        ? Math.min(20, Number(q.page))
        : 1;
  try {
    if (
      Object.entries(q).some(
        ([k, v]) =>
          !["kind", "page", "taxonomy"].includes(k) ||
          typeof v !== "string" ||
          v.length > 40,
      ) ||
      (q.kind !== undefined &&
        !["category", "collection"].includes(String(q.kind))) ||
      (q.page !== undefined &&
        (!/^[1-9]\d?$/.test(String(q.page)) || Number(q.page) > 20))
    )
      throw Error();
    state = await admin("/merchant-taxonomy");
  } catch {}
  return (
    <MerchantShell locale={locale} active="taxonomy">
      <MerchantTaxonomy
        locale={locale}
        state={state}
        kind={kind}
        page={page}
        result={typeof q.taxonomy === "string" ? q.taxonomy : undefined}
      />
    </MerchantShell>
  );
}
