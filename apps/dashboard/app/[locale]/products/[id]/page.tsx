// Preserve same-origin native form posts; never send the page URL to another origin.
export const metadata = { referrer: "same-origin" as const };
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { MerchantProductDetail } from "../../../../components/merchant-products";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const raw = await searchParams;
  const query = Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [
      k,
      typeof v === "string" ? v : undefined,
    ]),
  );
  return <MerchantProductDetail locale={locale} id={id} query={query} />;
}
