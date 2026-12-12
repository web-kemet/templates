import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import { FurniStorefront } from "../../../components/furni-storefront";
const pages = [
  "privacy",
  "terms",
  "shipping",
  "returns",
  "shop",
  "about",
  "blog",
  "contact",
  "cart",
  "checkout",
  "thankyou",
  "product",
  "article",
  "account",
];
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; page: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, page } = await params;
  if (!isLocale(locale) || !pages.includes(page)) notFound();
  const raw = await searchParams;
  const query = Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [
      k,
      typeof v === "string" ? v : undefined,
    ]),
  );
  return <FurniStorefront locale={locale} page={page} query={query} />;
}
