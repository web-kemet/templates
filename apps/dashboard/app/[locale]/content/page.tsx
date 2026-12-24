import { message } from "@bubbles/locale/merchant-messages";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { admin, requireMerchant } from "../../../lib/medusa-admin";
import { MerchantShell } from "../../../components/merchant-shell";
import { renderContentPreview } from "../../../lib/content-preview-actions";
import { MerchantContent } from "../../../components/merchant-content";
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  await requireMerchant(locale);
  const { draft, revision } = await admin<{
    draft: Record<string, string>;
    revision: string;
  }>("/storefront-content");
  const { assets } = await admin<{
    assets: { id: string; url: string; alt_en: string; alt_ar: string }[];
  }>("/media-library");
  const products: { handle: string; title: string }[] = [];
  let total = 0;
  do {
    const result = await admin<{
      products: { handle: string; title: string }[];
      count: number;
    }>(
      `/products?status[]=published&limit=100&offset=${products.length}&fields=handle,title`,
    );
    products.push(...result.products);
    total = result.count;
    if (!result.products.length) break;
  } while (products.length < total);
  return (
    <MerchantShell locale={locale} active="content">
      <h1>{message(locale, "m0393")}</h1>
      <MerchantContent
        previewAction={renderContentPreview}
        initial={{ ...draft, _revision: revision }}
        locale={locale}
        products={products}
        assets={assets}
      />
    </MerchantShell>
  );
}
