import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale/merchant";
import { MerchantProducts } from "../../../components/merchant-products";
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
  return <MerchantProducts locale={locale} query={query} />;
}
