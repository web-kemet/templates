"use client";
import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { finalizeHostedPayment } from "../lib/payment-actions";
export function FinalizePaymentForm({ locale }: { locale: "en" | "ar" }) {
  const ar = locale === "ar";
  const [state, action, pending] = useActionState(finalizeHostedPayment, {});
  const router = useRouter();
  useEffect(() => {
    if (state.notice === "order") router.refresh();
  }, [state.notice, router]);
  return (
    <form action={action}>
      <input type="hidden" name="locale" value={locale} />
      <button
        className="f-btn"
        disabled={
          pending || state.notice === "review" || state.notice === "order"
        }
      >
        {pending
          ? ar
            ? "جارٍ التحقق…"
            : "Verifying…"
          : ar
            ? "التحقق من الدفع وإتمام الطلب"
            : "Verify payment and finalize order"}
      </button>
      {state.notice && state.notice !== "order" && (
        <p role="status">
          {state.notice === "pending"
            ? ar
              ? "لم يُؤكّد الدفع بعد. لا تدفع مجدداً؛ يمكنك تحديث الحالة لاحقاً."
              : "Payment is not confirmed yet. Do not pay again; you can check status later."
            : ar
              ? "تعذّر تأكيد إتمام الطلب. تواصل مع المتجر قبل إعادة الدفع."
              : "Order completion could not be confirmed. Contact the store before paying again."}
        </p>
      )}
    </form>
  );
}
