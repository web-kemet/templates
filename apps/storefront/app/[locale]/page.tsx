import { FurniStorefront } from "../../components/furni-storefront";
import { isLocale } from "@bubbles/locale";
import { notFound } from "next/navigation";
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <FurniStorefront locale={locale} />;
}
