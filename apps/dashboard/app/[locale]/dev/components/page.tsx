import { Workspace } from "@bubbles/ui";
import { isLocale } from "@bubbles/locale/merchant";
import { notFound } from "next/navigation";
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <Workspace locale={locale} surface="dashboard" />;
}
