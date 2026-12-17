import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import { NativeStripeFinish } from "../../../components/native-stripe-checkout";
import { nativeStripeTestRequested } from "../../../lib/native-stripe-policy";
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
  if (!isLocale(locale) || !nativeStripeTestRequested(process.env)) notFound();
  return (
    <main className="f-section">
      <div className="f-container">
        <h1>
          {locale === "ar"
            ? "إتمام طلب Stripe التجريبي"
            : "Complete Stripe test order"}
        </h1>
        <NativeStripeFinish locale={locale} scrubReturn />
      </div>
    </main>
  );
}
