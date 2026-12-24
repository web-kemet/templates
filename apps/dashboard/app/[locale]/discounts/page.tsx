// Keep native form Origin available without disclosing the page URL externally.
export const metadata = { referrer: "same-origin" as const };
import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { MerchantOffers } from "../../../components/merchant-offers";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const raw = await searchParams;
  const query = Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [
      k,
      typeof v === "string" ? v : undefined,
    ]),
  );
  return <MerchantOffers locale={locale} query={query} />;
}
