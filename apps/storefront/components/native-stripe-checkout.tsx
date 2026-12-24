"use client";
import { completeNativeIyzicoOrder } from "../lib/native-iyzico-actions";
import { useActionState, useMemo, useState, useEffect } from "react";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js/pure";
import {
  startNativeStripe,
  completeNativeStripe,
  type NativeStripeFinishState,
} from "../lib/native-stripe-actions";
import { useCheckoutDirty } from "./checkout-forms";
import { completeNativeMoyasar } from "../lib/native-moyasar-actions";
import { money } from "../lib/money";
function Receipt({
  result,
  locale,
}: {
  result: NativeStripeFinishState;
  locale: "en" | "ar";
}) {
  const ar = locale === "ar";
  return (
    <div role="status">
      {result.status === "order" && result.order ? (
        <>
          <h3>{ar ? "تم إنشاء طلبك" : "Your order has been placed"}</h3>
          <p>
            {ar ? "رقم الطلب" : "Order number"}: {result.order.display_id} —{" "}
            {money(result.order.total, result.order.currency_code, locale)}
          </p>
          <p>
            {ar
              ? "هذه عملية اختبار وليست دفعة فعلية."
              : "This is a test transaction, not a live payment."}
          </p>
        </>
      ) : (
        <p>
          {ar
            ? "إتمام الطلب غير مؤكد بعد. تحقق مجدداً أو تواصل مع المتجر؛ لا تبدأ عملية دفع أخرى."
            : "Order completion is not confirmed yet. Check again or contact the store; do not start another payment."}
        </p>
      )}
    </div>
  );
}
export function NativePaymentFinish({
  locale,
  scrubReturn = false,
  gateway = "stripe",
}: {
  locale: "en" | "ar";
  scrubReturn?: boolean;
  gateway?: "stripe" | "moyasar" | "iyzico";
}) {
  const [result, setResult] = useState<NativeStripeFinishState>({}),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (scrubReturn)
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname,
      );
  }, [scrubReturn]);
  async function verify() {
    setBusy(true);
    try {
      setResult(
        await (gateway === "iyzico"
          ? completeNativeIyzicoOrder()
          : gateway === "moyasar"
            ? completeNativeMoyasar()
            : completeNativeStripe()),
      );
    } catch {
      setResult({ status: "pending" });
    } finally {
      setBusy(false);
    }
  }
  return (
    <section>
      <p>
        {locale === "ar"
          ? "العودة من بوابة الدفع ليست دليلاً على نجاح الدفع. تحقّق من إتمام الطلب لدى المتجر."
          : "Returning from the payment provider is not proof of payment. Verify order completion with the store."}
      </p>
      {result.status && <Receipt result={result} locale={locale} />}
      <button
        className="f-btn"
        type="button"
        disabled={busy || result.status === "order"}
        onClick={verify}
      >
        {locale === "ar" ? "التحقق من إتمام الطلب" : "Verify order completion"}
      </button>
    </section>
  );
}
export function NativeStripeFinish(props: {
  locale: "en" | "ar";
  scrubReturn?: boolean;
}) {
  return <NativePaymentFinish {...props} gateway="stripe" />;
}
function Confirm({ locale }: { locale: "en" | "ar" }) {
  const stripe = useStripe(),
    elements = useElements(),
    dirty = useCheckoutDirty();
  const [busy, setBusy] = useState(false),
    [submitted, setSubmitted] = useState(false),
    [notice, setNotice] = useState(false),
    [result, setResult] = useState<NativeStripeFinishState>({});
  async function pay(event: React.FormEvent) {
    event.preventDefault();
    if (!stripe || !elements || dirty || busy || submitted) return;
    setBusy(true);
    setNotice(false);
    try {
      const response = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/${locale}/stripe-return`,
        },
        redirect: "if_required",
      });
      if (response.error) {
        setNotice(true);
        if (!["card_error", "validation_error"].includes(response.error.type))
          setSubmitted(true);
        return;
      }
      setSubmitted(true);
      setResult(await completeNativeStripe());
    } catch {
      setNotice(true);
      setSubmitted(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <form onSubmit={pay}>
        <PaymentElement />
        {dirty && (
          <p role="alert">
            {locale === "ar"
              ? "احفظ التوصيل وراجع الأسعار قبل الدفع."
              : "Save delivery and review prices before payment."}
          </p>
        )}
        {notice && (
          <p role="alert">
            {locale === "ar"
              ? "لم نتأكد من الدفع. لا تبدأ دفعة جديدة إذا كانت النتيجة غير محسومة. استخدم التحقق من الطلب أدناه."
              : "Payment could not be confirmed. Do not start a new payment if the outcome is uncertain. Use order verification below."}
          </p>
        )}
        <button
          className="f-btn"
          type="submit"
          disabled={!stripe || !elements || busy || dirty || submitted}
        >
          {locale === "ar" ? "تأكيد دفعة اختبار" : "Confirm test payment"}
        </button>
      </form>
      {result.status && <Receipt result={result} locale={locale} />}
      <NativeStripeFinish locale={locale} />
    </>
  );
}
function Payment({
  publishableKey,
  clientSecret,
  locale,
}: {
  publishableKey: string;
  clientSecret: string;
  locale: "en" | "ar";
}) {
  const stripe = useMemo(() => loadStripe(publishableKey), [publishableKey]);
  return (
    <Elements
      stripe={stripe}
      options={{ clientSecret, locale: locale === "ar" ? "ar" : "en" }}
    >
      <Confirm locale={locale} />
    </Elements>
  );
}
export function NativeStripeCheckout({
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
  const [state, action, pending] = useActionState(startNativeStripe, {}),
    dirty = useCheckoutDirty();
  const ar = locale === "ar";
  return (
    <section
      aria-label={ar ? "الدفع التجريبي عبر Stripe" : "Stripe test checkout"}
    >
      <h4>Stripe — {ar ? "اختبار فقط" : "test mode only"}</h4>
      <p>
        {ar
          ? "يستخدم هذا المسار إعداد Stripe التجريبي للنشر، وليس مسودات بيانات التاجر. لا تُدخل بطاقة حقيقية."
          : "This reference flow uses the deployment's Stripe test configuration, not merchant credential drafts. Do not use a real card."}
      </p>
      {state.status === "ready" &&
      state.publishableKey &&
      state.clientSecret ? (
        <Payment
          locale={locale}
          publishableKey={state.publishableKey}
          clientSecret={state.clientSecret}
        />
      ) : (
        <form action={action}>
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="revision" value={revision} />
          <input type="hidden" name="price_revision" value={priceRevision} />
          {state.status && (
            <p role="alert">
              {ar
                ? "الدفع غير متاح أو تغيرت السلّة. راجع العنوان والأسعار والتوصيل وإعداد بوابة الاختبار قبل المحاولة."
                : "Checkout is unavailable or the cart changed. Review address, prices, delivery and test-gateway configuration before retrying."}
            </p>
          )}
          <button className="f-btn" disabled={!confirmed || dirty || pending}>
            {ar ? "اختيار Stripe التجريبي" : "Choose Stripe test checkout"}
          </button>
        </form>
      )}
    </section>
  );
}
