import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { direction, isLocale } from "@bubbles/locale";
import { Providers } from "@bubbles/ui";
import "@bubbles/ui/styles.css";
import "../merchant.css";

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
        ? "bubbles — إدارة المتجر"
        : "bubbles — Merchant overview",
    description: arabic
      ? "إدارة كتالوج bubbles عبر Medusa. بقية عمليات الإدارة قيد التطوير."
      : "bubbles merchant workspace. Catalog management connected to Medusa; other operations remain in development.",
    icons: { icon: "/bubbles/icon.png", apple: "/bubbles/icon.png" },
    robots: { index: false, follow: false },
    other: { "page-type": "software", "site-kind": "software" },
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
  return (
    <html lang={locale} dir={direction(locale)} data-type="software">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
