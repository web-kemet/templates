import { MerchantLanguageSwitcher } from "../../components/merchant-language-switcher";
import { message } from "@bubbles/locale/merchant-messages";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { direction, isLocale } from "@bubbles/locale/merchant";
import { Providers } from "@bubbles/ui";
import "@bubbles/ui/styles.css";
import "../merchant.css";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const arabic = locale === "ar";
  const lab =
    (await headers()).get("x-bubbles-page-path")?.includes("/dev/components") ??
    false;
  return {
    title: lab ? message(locale, "m0584") : message(locale, "m0585"),
    description: message(locale, "m0586"),
    icons: { icon: "/bubbles/icon.png", apple: "/bubbles/icon.png" },
    robots: { index: false, follow: false },
    referrer: "no-referrer",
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
        <Providers>
          <div className="m-languagebar">
            <MerchantLanguageSwitcher locale={locale} />
          </div>
          {children}
        </Providers>
      </body>
    </html>
  );
}
