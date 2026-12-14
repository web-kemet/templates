import { FinalizePaymentForm } from "../../../components/finalize-payment-form";
import { money } from "../../../lib/money";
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
  const result = await paymentReturnStatus();
  const status = result.status;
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
    order: ["Your order has been placed.", "تم إنشاء طلبك."],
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
          {status === "order" && result.order && (
            <p>
              {ar ? "رقم الطلب" : "Order number"}: {result.order.display_id} —{" "}
              {money(result.order.total, result.order.currency_code, locale)}
            </p>
          )}
          {status === "order" && result.order && (
            <section aria-label={ar ? "تفاصيل الطلب" : "Order details"}>
              {result.order.details ? (
                <>
                  <div style={{ overflowX: "auto" }}>
                    <table className="f-order-table">
                      <thead>
                        <tr>
                          <th>{ar ? "المنتج" : "Product"}</th>
                          <th>{ar ? "الكمية" : "Quantity"}</th>
                          <th>{ar ? "سعر الوحدة" : "Unit price"}</th>
                          <th>{ar ? "الإجمالي" : "Total"}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.order.details.items.map((item, index) => (
                          <tr key={index}>
                            <td>
                              {item.title}
                              {item.variant && <small> — {item.variant}</small>}
                            </td>
                            <td>{item.quantity}</td>
                            <td>
                              {money(
                                item.unit_price,
                                result.order!.currency_code,
                                locale,
                              )}
                            </td>
                            <td>
                              {money(
                                item.total,
                                result.order!.currency_code,
                                locale,
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {result.order.details.items_truncated && (
                    <p>
                      {ar
                        ? "يُعرض أول ١٠٠ بند فقط. تواصل مع المتجر للحصول على التفاصيل الكاملة."
                        : "Only the first 100 items are shown. Contact the store for full details."}
                    </p>
                  )}
                  <dl>
                    {[
                      [
                        ar ? "المجموع الفرعي" : "Subtotal",
                        result.order.details.subtotal,
                      ],
                      [
                        ar ? "الشحن" : "Shipping",
                        result.order.details.shipping_total,
                      ],
                      [ar ? "الضريبة" : "Tax", result.order.details.tax_total],
                      [
                        ar ? "الخصم" : "Discount",
                        result.order.details.discount_total,
                      ],
                    ].map(([label, value]) => (
                      <div key={String(label)}>
                        <dt>{label}</dt>
                        <dd>
                          {money(
                            Number(value),
                            result.order!.currency_code,
                            locale,
                          )}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </>
              ) : (
                <p>
                  {ar
                    ? "تفاصيل البنود غير متاحة مؤقتاً. تأكيد الطلب أعلاه لا يتغير."
                    : "Item details are temporarily unavailable. The order confirmation above is unchanged."}
                </p>
              )}
              <p>
                {ar
                  ? "هذا ملخص طلب، وليس فاتورة ضريبية أو إثبات شحن أو حالة استرداد محدّثة."
                  : "This is an order summary, not a tax invoice, dispatch confirmation or current refund statement."}
              </p>
            </section>
          )}
          {status === "pending" && <FinalizePaymentForm locale={locale} />}
          <p>
            {ar
              ? "العودة من مزوّد الدفع ليست دليلاً على الدفع أو إتمام الطلب. لا يتم إتمام الطلب إلا بعد التحقق من الدفع على الخادم."
              : "A provider redirect is not proof of payment or order completion. Order finalization requires server-side payment verification."}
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
