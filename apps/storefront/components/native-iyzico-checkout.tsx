"use client";
import { useActionState } from "react";
import { startNativeIyzico } from "../lib/native-iyzico-actions";
import { useCheckoutDirty } from "./checkout-forms";
import { NativePaymentFinish } from "./native-stripe-checkout";
export function NativeIyzicoCheckout({
  locale,
  revision,
  priceRevision,
  confirmed,
}: {
  locale: "en" | "ar";
  revision: string;
  priceRevision: string;
  confirmed: boolean;
}) {
  const [state, action, pending] = useActionState(startNativeIyzico, {}),
    dirty = useCheckoutDirty(),
    ar = locale === "ar";
  const messages = {
    disabled: ar
      ? "الدفع التجريبي غير متاح. إعداد البوابة أو عنوان IP الموثوق غير مكتمل."
      : "Test checkout is unavailable. Gateway or trusted client-IP setup is incomplete.",
    delivery: ar
      ? "احفظ التوصيل وراجع الأسعار أولاً."
      : "Save delivery and review prices first.",
    identity: ar
      ? "أدخل رقم الهوية الصحيح وأكد استخدام عنوان التوصيل للفوترة."
      : "Enter a valid identity number and confirm billing uses your delivery address.",
    owner: ar
      ? "هذه السلة لم تُنشأ مع حماية ملكية الدفع. احتفظ بمحتوياتها وتواصل مع المتجر؛ لا تبدأ دفعات مكررة."
      : "This cart predates protected payment ownership. Keep its contents and contact the store; do not start duplicate payments.",
    review: ar
      ? "تتطلب عملية الدفع مراجعة. لا تبدأ دفعة أخرى؛ تحقق من الطلب أو تواصل مع المتجر."
      : "Checkout needs review. Do not start another payment; verify the order or contact the store.",
  };
  return (
    <section
      aria-label={ar ? "الدفع التجريبي عبر iyzico" : "iyzico test checkout"}
    >
      <h4>iyzico — {ar ? "اختبار فقط" : "test mode only"}</h4>
      <p>
        {ar
          ? "ستنتقل إلى صفحة iyzico التجريبية الآمنة. لا تستخدم بطاقة أو هوية حقيقية في الاختبار. هذا المسار لا يستخدم حساب التاجر المحفوظ."
          : "You will leave the store for iyzico’s secure sandbox page. Do not use real card or identity details in testing. This path does not use saved merchant accounts."}
      </p>
      <form action={action}>
        <input type="hidden" name="revision" value={revision} />
        <input type="hidden" name="price_revision" value={priceRevision} />
        <fieldset disabled={pending || dirty || !confirmed}>
          <legend>
            {ar ? "بيانات iyzico المطلوبة" : "Required iyzico buyer details"}
          </legend>
          <label>
            {ar ? "رقم الهوية (اختباري)" : "Identity number (test only)"}
            <input
              name="identity_number"
              type="text"
              inputMode="numeric"
              pattern="[0-9]{5,20}"
              minLength={5}
              maxLength={20}
              required
              autoComplete="off"
              aria-describedby="iyzico-identity-help"
            />
          </label>
          <p id="iyzico-identity-help">
            {ar
              ? "تُرسل هذه البيانات إلى iyzico للتحقق ولا تُحفظ في سجل محاولة الدفع. استخدم بيانات الاختبار المعتمدة من iyzico فقط."
              : "Sent to iyzico for buyer verification; not retained in the payment-attempt ledger. Use only iyzico’s documented sandbox buyer details."}
          </p>
          <label>
            <input type="checkbox" name="billing_same_as_shipping" required />
            {ar
              ? "أؤكد أن عنوان الفوترة مطابق لعنوان التوصيل المحفوظ."
              : "I confirm my billing address is the saved delivery address."}
          </label>
          <button className="f-btn" disabled={pending || dirty || !confirmed}>
            {pending
              ? ar
                ? "جارٍ التحقق…"
                : "Checking…"
              : ar
                ? "المتابعة إلى iyzico التجريبي"
                : "Continue to iyzico sandbox"}
          </button>
        </fieldset>
        {state.status && <p role="alert">{messages[state.status]}</p>}
      </form>
      <NativePaymentFinish locale={locale} gateway="iyzico" />
      <p>
        <a href={`/${locale}/cart`}>
          {ar ? "العودة إلى السلة" : "Back to cart"}
        </a>{" "}
        ·{" "}
        <a
          href="https://docs.iyzico.com/en/getting-started/preliminaries/sandbox"
          target="_blank"
          rel="noopener noreferrer"
        >
          {ar ? "دليل اختبار iyzico" : "iyzico sandbox guide"}
        </a>
      </p>
    </section>
  );
}
