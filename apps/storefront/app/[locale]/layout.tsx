import { storefrontContent } from "../../lib/content";
import { brandSettings } from "../../lib/brand";
import type { CSSProperties } from "react";
import { Suspense } from "react";
import { PageImageLoader } from "../../components/page-image-loader";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { direction, isLocale } from "@bubbles/locale";
import { Providers } from "@bubbles/ui";
import "@bubbles/ui/styles.css";
import "../furni.css";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const arabic = locale === "ar";
  const brand = await brandSettings();
  const content = await storefrontContent();
  const lab =
    (await headers()).get("x-bubbles-page-path")?.includes("/dev/components") ??
    false;
  return {
    title: brand[arabic ? "name_ar" : "name_en"],
    description:
      content[arabic ? "seo_description_ar" : "seo_description_en"] ||
      brand[arabic ? "description_ar" : "description_en"],
    icons: { icon: brand.favicon, apple: brand.favicon },
    robots: { index: false, follow: false },
    other: {
      "page-type": lab ? "software" : "product",
      "site-kind": lab ? "software" : "other",
    },
  };
}
export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const brand = await brandSettings();
  const keys: Record<string, string> = {
    foam: "foam-white",
    aqua: "aqua-foam",
    mint: "sparkling-mint",
    periwinkle: "periwinkle-calm",
    apricot: "sunbeam-apricot",
    ink: "deep-teal-ink",
  };
  const theme = Object.fromEntries(
    Object.entries(keys).map(([key, token]) => [
      `--color-${token}`,
      brand[key],
    ]),
  ) as CSSProperties;
  const lab =
    (await headers()).get("x-bubbles-page-path")?.includes("/dev/components") ??
    false;
  return (
    <html
      lang={locale}
      dir={direction(locale)}
      data-type={lab ? "software" : "product"}
    >
      <body style={theme}>
        <Providers>
          {children}
          <Suspense fallback={null}>
            <PageImageLoader ar={locale === "ar"} />
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
