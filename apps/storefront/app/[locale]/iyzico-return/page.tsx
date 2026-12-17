import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import { NativePaymentFinish } from "../../../components/native-stripe-checkout";
import { nativeIyzicoTestRequested } from "../../../lib/native-iyzico-policy";
export const dynamic = "force-dynamic";
export const metadata = {
  referrer: "no-referrer" as const,
  robots: { index: false, follow: false },
};
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale) || !nativeIyzicoTestRequested(process.env)) notFound();
  return (
    <main className="f-section">
      <div className="f-container">
        <h1>
          {locale === "ar"
            ? "العودة من iyzico التجريبي"
            : "Return from iyzico sandbox"}
        </h1>
        <NativePaymentFinish locale={locale} gateway="iyzico" scrubReturn />
        <p>
          <a href={`/${locale}/checkout`}>
            {locale === "ar" ? "العودة إلى الدفع" : "Back to checkout"}
          </a>{" "}
          · <a href={`/${locale}/cart`}>{locale === "ar" ? "السلة" : "Cart"}</a>
        </p>
      </div>
    </main>
  );
}
