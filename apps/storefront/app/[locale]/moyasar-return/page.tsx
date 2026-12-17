import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import { NativePaymentFinish } from "../../../components/native-stripe-checkout";
import { nativeMoyasarTestRequested } from "../../../lib/native-moyasar-policy";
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
  if (!isLocale(locale) || !nativeMoyasarTestRequested(process.env)) notFound();
  return (
    <main className="f-section">
      <div className="f-container">
        <h1>
          {locale === "ar"
            ? "إتمام طلب Moyasar التجريبي"
            : "Complete Moyasar test order"}
        </h1>
        <NativePaymentFinish locale={locale} gateway="moyasar" scrubReturn />
      </div>
    </main>
  );
}
