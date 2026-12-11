import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import { FurniStorefront } from "../../../../components/furni-storefront";
import { catalog } from "../../../../lib/commerce";
import { titleOf } from "../../../../lib/catalog-view";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; handle: string }>;
}) {
  const { locale, handle } = await params;
  try {
    const p = (await catalog()).find((p) => p.handle === handle);
    return { title: p ? `${titleOf(p, locale)} — bubbles` : "bubbles" };
  } catch {
    return { title: "bubbles" };
  }
}
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; handle: string }>;
}) {
  const { locale, handle } = await params;
  if (!isLocale(locale)) notFound();
  return <FurniStorefront locale={locale} page="product" query={{ handle }} />;
}
