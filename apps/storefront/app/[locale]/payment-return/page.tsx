import { notFound } from "next/navigation";
import { isLocale } from "@bubbles/locale";
import { paymentReturnStatus } from "../../../lib/payment-checkout";
export const dynamic = "force-dynamic";
export default async function PaymentReturn({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const ar = locale === "ar";
  const status = await paymentReturnStatus();
  const labels = {
    disabled: ["Payment is not enabled.", "الدفع غير مفعّل."],
    missing: [
      "No active checkout could be found in this browser. Contact the store if you have already paid.",
      "لم نعثر على عملية دفع نشطة في هذا المتصفح. تواصل مع المتجر إذا كنت قد دفعت.",
    ],
    pending: [
      "Payment verification is pending. Do not pay again while the earlier invoice may still be payable.",
      "التحقق من الدفع قيد الانتظار. لا تدفع مجدداً ما دامت الفاتورة السابقة قد تكون قابلة للدفع.",
    ],
    review: [
      "This payment needs review. Contact the store before starting another payment.",
      "تحتاج عملية الدفع إلى مراجعة. تواصل مع المتجر قبل بدء دفع آخر.",
    ],
    recorded: [
      "A captured payment is recorded for this checkout. This page is not an order confirmation.",
      "سُجّل دفع محصّل لعملية الدفع هذه. هذه الصفحة ليست تأكيداً للطلب.",
    ],
    unavailable: [
      "Payment status is temporarily unavailable. Do not assume payment failed or retry payment.",
      "حالة الدفع غير متاحة مؤقتاً. لا تفترض فشل الدفع ولا تكرره.",
    ],
  };
  return (
    <main className="f-section">
      <div className="f-container">
        <div className="f-panel" role="status">
          <h1>{ar ? "حالة الدفع" : "Payment status"}</h1>
          <p>{labels[status][ar ? 1 : 0]}</p>
          <p>
            {ar
              ? "العودة من مزوّد الدفع ليست دليلاً على الدفع أو إتمام الطلب. لا يتم إنشاء طلب من هذه الصفحة."
              : "A provider redirect is not proof of payment or order completion. This page does not create an order."}
          </p>
          <p>
            <a className="f-btn" href={`/${locale}/payment-return`}>
              {ar ? "تحديث الحالة" : "Refresh status"}
            </a>
          </p>
          <a href={`/${locale}/checkout`}>
            {ar ? "العودة إلى الدفع" : "Back to checkout"}
          </a>
        </div>
      </div>
    </main>
  );
}
