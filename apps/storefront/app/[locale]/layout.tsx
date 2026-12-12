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
  const lab =
    (await headers()).get("x-bubbles-page-path")?.includes("/dev/components") ??
    false;
  return {
    title: lab
      ? arabic
        ? "bubbles — مساحة التصميم"
        : "bubbles — Design room"
      : arabic
        ? "bubbles — الصابون"
        : "bubbles — Soap",
    description: arabic
      ? "متجر bubbles التطويري. الكتالوج والسلة متصلان بـMedusa، والدفع غير متاح."
      : "bubbles template-based development preview. Development Medusa catalog and cart; payment is not enabled.",
    icons: { icon: "/bubbles/icon.png", apple: "/bubbles/icon.png" },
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
  const lab =
    (await headers()).get("x-bubbles-page-path")?.includes("/dev/components") ??
    false;
  return (
    <html
      lang={locale}
      dir={direction(locale)}
      data-type={lab ? "software" : "product"}
    >
      <body>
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
