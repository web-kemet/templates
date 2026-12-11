import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import { FurniStorefront } from "../../../../components/furni-storefront";
import { catalog } from "../../../../lib/commerce";
import { collectionTitle } from "../../../../lib/catalog-view";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; handle: string }>;
}) {
  const { locale, handle } = await params;
  try {
    const p = (await catalog()).find((p) => p.collection?.handle === handle);
    return { title: p ? `${collectionTitle(p, locale)} — bubbles` : "bubbles" };
  } catch {
    return { title: "bubbles" };
  }
}
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; handle: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale, handle } = await params;
  if (!isLocale(locale)) notFound();
  const raw = await searchParams;
  const query = Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [
      k,
      typeof v === "string" ? v : undefined,
    ]),
  );
  return (
    <FurniStorefront
      locale={locale}
      page="shop"
      query={{ ...query, collection: handle }}
    />
  );
}
