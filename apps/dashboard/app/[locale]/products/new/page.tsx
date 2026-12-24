// Preserve same-origin native form posts; never send the page URL to another origin.
export const metadata = { referrer: "same-origin" as const };
import { message } from "@bubbles/locale/merchant-messages";
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { requireMerchant } from "../../../../lib/medusa-admin";
import { MerchantShell } from "../../../../components/merchant-shell";
import { ProductForm } from "../../../../components/merchant-product-form";
import { ProductMessage } from "../../../../components/merchant-products";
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
  const raw = await searchParams;
  return (
    <MerchantShell locale={locale} active="products">
      <h1>{message(locale, "m0007")}</h1>
      <ProductMessage
        locale={locale}
        query={{ error: typeof raw.error === "string" ? raw.error : undefined }}
      />
      <ProductForm locale={locale} />
    </MerchantShell>
  );
}
