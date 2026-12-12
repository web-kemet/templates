import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import { admin, requireMerchant } from "../../../lib/medusa-admin";
import { MerchantShell } from "../../../components/merchant-shell";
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
  return (
    <MerchantShell locale={locale} active="content">
      <h1>{locale === "ar" ? "محتوى المتجر" : "Storefront content"}</h1>
      <MerchantContent
        initial={{ ...draft, _revision: revision }}
        locale={locale}
      />
    </MerchantShell>
  );
}
